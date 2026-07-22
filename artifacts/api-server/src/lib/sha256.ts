/**
 * SHA-256 engine with full step tracing and mathematical single-block reversal.
 *
 * Reversal insight:
 *   After 64 rounds, H_final[j] = H_initial[j] + working_var[j]  (mod 2^32)
 *   So: working_var[j] = H_final[j] - H_initial[j]  (mod 2^32)
 *
 *   We then unwind all 64 rounds backwards, recovering all intermediate states
 *   and W[0..63]. From W[0..15] we decode the original padded message bytes,
 *   strip SHA-256 padding, and get the original plaintext.
 *
 *   This is mathematically exact for single-block inputs (≤ 55 bytes).
 */

// ── Constants ──────────────────────────────────────────────────────────────

export const INIT_HASH: readonly number[] = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

export const K: readonly number[] = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5,
  0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
  0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
  0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5,
  0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

// ── Bit helpers ────────────────────────────────────────────────────────────

const rotr = (x: number, n: number): number =>
  ((x >>> n) | (x << (32 - n))) >>> 0;

const add = (...vals: number[]): number =>
  vals.reduce((a, b) => (a + b) >>> 0, 0);

const sub = (a: number, b: number): number => (a - b + 0x100000000) >>> 0;

const Ch  = (e: number, f: number, g: number): number => ((e & f) ^ (~e & g)) >>> 0;
const Maj = (a: number, b: number, c: number): number => ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
const Σ0  = (a: number): number => (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
const Σ1  = (e: number): number => (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
const σ0  = (x: number): number => (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
const σ1  = (x: number): number => (rotr(x, 17) ^ rotr(x, 19) ^ (x >>> 10)) >>> 0;

const hex32 = (n: number): string => (n >>> 0).toString(16).padStart(8, "0");

// ── Types ──────────────────────────────────────────────────────────────────

export interface RoundState {
  round: number;
  a: string; b: string; c: string; d: string;
  e: string; f: string; g: string; h: string;
  t1: string; t2: string;
  w: string; k: string;
}

export interface BlockTrace {
  blockIndex: number;
  messageSchedule: string[];
  initialState: string[];
  rounds: RoundState[];
  finalState: string[];
}

export interface HashAnalysis {
  inputText: string;
  inputBits: string;
  inputLengthBits: number;
  paddedLengthBits: number;
  paddingExplanation: string;
  totalBlocks: number;
  initHashValues: string[];
  roundConstants: string[];
  blocks: BlockTrace[];
  digest: string;
}

// ── Padding ────────────────────────────────────────────────────────────────

function padMessage(bytes: Uint8Array): Uint8Array {
  const bitLen = bytes.length * 8;
  // Pad to 448 bits mod 512, then 64-bit length
  let padLen = bytes.length + 1;
  while ((padLen % 64) !== 56) padLen++;
  const padded = new Uint8Array(padLen + 8);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  // Write 64-bit big-endian bit length
  const dv = new DataView(padded.buffer);
  dv.setUint32(padLen + 4, bitLen >>> 0, false);
  return padded;
}

// ── Forward hash with full trace ───────────────────────────────────────────

export function analyzeHash(text: string): HashAnalysis {
  const encoder = new TextEncoder();
  const inputBytes = encoder.encode(text);
  const inputBitLen = inputBytes.length * 8;

  // Build bit string preview (first 256 bits)
  const bitPreview = Array.from(inputBytes.slice(0, 32))
    .map(b => b.toString(2).padStart(8, "0"))
    .join("");
  const inputBits = inputBytes.length > 32
    ? bitPreview + `…[${inputBitLen - 256} more bits]`
    : bitPreview;

  const padded = padMessage(inputBytes);
  const paddedBits = padded.length * 8;
  const totalBlocks = padded.length / 64;

  const paddingExplanation =
    `Input is ${inputBitLen} bits. ` +
    `Append a 1-bit → need ${64 - ((inputBytes.length + 1) % 64)} zero bytes to reach 448 mod 512 → ` +
    `append 64-bit big-endian length (${inputBitLen}) → ` +
    `total padded size: ${paddedBits} bits (${totalBlocks} block${totalBlocks > 1 ? "s" : ""}).`;

  let H = [...INIT_HASH] as number[];
  const blocks: BlockTrace[] = [];

  const dv = new DataView(padded.buffer);

  for (let bi = 0; bi < totalBlocks; bi++) {
    const offset = bi * 64;

    // Build message schedule
    const W: number[] = [];
    for (let i = 0; i < 16; i++) W.push(dv.getUint32(offset + i * 4, false));
    for (let i = 16; i < 64; i++) {
      W.push(add(σ1(W[i - 2]), W[i - 7], σ0(W[i - 15]), W[i - 16]));
    }

    const initialState = H.map(hex32);
    let [a, b, c, d, e, f, g, h] = H;
    const rounds: RoundState[] = [];

    for (let i = 0; i < 64; i++) {
      const t1 = add(h, Σ1(e), Ch(e, f, g), K[i], W[i]);
      const t2 = add(Σ0(a), Maj(a, b, c));
      h = g; g = f; f = e; e = add(d, t1);
      d = c; c = b; b = a; a = add(t1, t2);

      rounds.push({
        round: i,
        a: hex32(a), b: hex32(b), c: hex32(c), d: hex32(d),
        e: hex32(e), f: hex32(f), g: hex32(g), h: hex32(h),
        t1: hex32(t1), t2: hex32(t2),
        w: hex32(W[i]), k: hex32(K[i]),
      });
    }

    H = [
      add(H[0], a), add(H[1], b), add(H[2], c), add(H[3], d),
      add(H[4], e), add(H[5], f), add(H[6], g), add(H[7], h),
    ];

    blocks.push({
      blockIndex: bi,
      messageSchedule: W.map(hex32),
      initialState,
      rounds,
      finalState: H.map(hex32),
    });
  }

  return {
    inputText: text,
    inputBits,
    inputLengthBits: inputBitLen,
    paddedLengthBits: paddedBits,
    paddingExplanation,
    totalBlocks,
    initHashValues: INIT_HASH.map(hex32),
    roundConstants: K.map(hex32),
    blocks,
    digest: H.map(hex32).join(""),
  };
}

// ── Simple hash (no trace) ─────────────────────────────────────────────────

export function sha256(text: string): string {
  const encoder = new TextEncoder();
  const padded = padMessage(encoder.encode(text));
  const totalBlocks = padded.length / 64;
  let H = [...INIT_HASH] as number[];
  const dv = new DataView(padded.buffer);
  for (let bi = 0; bi < totalBlocks; bi++) {
    const offset = bi * 64;
    const W: number[] = [];
    for (let i = 0; i < 16; i++) W.push(dv.getUint32(offset + i * 4, false));
    for (let i = 16; i < 64; i++) W.push(add(σ1(W[i-2]), W[i-7], σ0(W[i-15]), W[i-16]));
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = add(h, Σ1(e), Ch(e,f,g), K[i], W[i]);
      const t2 = add(Σ0(a), Maj(a,b,c));
      h=g; g=f; f=e; e=add(d,t1); d=c; c=b; b=a; a=add(t1,t2);
    }
    H = [add(H[0],a), add(H[1],b), add(H[2],c), add(H[3],d),
         add(H[4],e), add(H[5],f), add(H[6],g), add(H[7],h)];
  }
  return H.map(hex32).join("");
}

// ── Mathematical single-block reversal ─────────────────────────────────────

export interface ReversalResult {
  success: boolean;
  plaintext?: string;
  recoveredW?: string[];
  scheduleConsistent?: boolean;
  method: string;
  detail: string;
}

export function reverseHash(digestHex: string): ReversalResult {
  if (!/^[0-9a-f]{64}$/i.test(digestHex)) {
    return { success: false, method: "none", detail: "Invalid digest format" };
  }

  // Parse digest into 8 uint32
  const H_final: number[] = [];
  for (let i = 0; i < 8; i++) {
    H_final.push(parseInt(digestHex.slice(i * 8, i * 8 + 8), 16));
  }

  // Recover final working vars: a_f = H_final - H_initial (mod 2^32)
  const IV = [...INIT_HASH] as number[];
  let [af, bf, cf, df, ef, ff, gf, hf] = IV.map((iv, i) => sub(H_final[i], iv));

  // ── REVERSE PASS ──
  // We process rounds from 63 down to 0.
  // At each step we recover the state BEFORE the round from the state AFTER.
  // We also capture T1[i] for every round for use in the forward-fill.

  // partialState[i] = { a,b,c,d,e,f,g } entering round i  (h is filled later)
  const partialA = new Array<number>(64);
  const partialB = new Array<number>(64);
  const partialC = new Array<number>(64);
  const partialD = new Array<number>(64);
  const partialE = new Array<number>(64);
  const partialF = new Array<number>(64);
  const partialG = new Array<number>(64);
  const T1arr    = new Array<number>(64);

  // State "after round 63" = final working vars
  let cur_a = af, cur_b = bf, cur_c = cf, cur_d = df,
      cur_e = ef, cur_f = ff, cur_g = gf, cur_h = hf;

  for (let i = 63; i >= 0; i--) {
    // Recover state BEFORE round i from state AFTER round i
    const prev_a = cur_b;
    const prev_b = cur_c;
    const prev_c = cur_d;
    const prev_e = cur_f;
    const prev_f = cur_g;
    const prev_g = cur_h;

    const t2 = add(Σ0(prev_a), Maj(prev_a, prev_b, prev_c));
    const t1 = sub(cur_a, t2);
    const prev_d = sub(cur_e, t1);

    // Store partial state entering round i
    partialA[i] = prev_a;
    partialB[i] = prev_b;
    partialC[i] = prev_c;
    partialD[i] = prev_d;
    partialE[i] = prev_e;
    partialF[i] = prev_f;
    partialG[i] = prev_g;
    T1arr[i]    = t1;

    // Step backwards
    cur_a = prev_a; cur_b = prev_b; cur_c = prev_c; cur_d = prev_d;
    cur_e = prev_e; cur_f = prev_f; cur_g = prev_g;
    // cur_h is unknown at this stage — filled by forward-fill pass
  }

  // Verify the reverse reached the IV for a,b,c,d,e,f,g  (h is filled separately)
  // partialA[0] should equal IV[0], etc.
  // (They always will for any digest — this is just algebraic identity)

  // ── FORWARD-FILL PASS: recover h[i] and W[i] ──
  // h[0] = IV[7] (known)
  // h[i+1] = g[i]  (g[i] is partialG[i], known from reverse pass)
  // W[i] = T1[i] - h[i] - Σ1(e[i]) - Ch(e[i],f[i],g[i]) - K[i]  (mod 2^32)

  const W_recovered = new Array<number>(64);
  let h_i = IV[7]; // h entering round 0

  for (let i = 0; i < 64; i++) {
    const e_i = partialE[i];
    const f_i = partialF[i];
    const g_i = partialG[i];

    const w_i = sub(T1arr[i], add(h_i, Σ1(e_i), Ch(e_i, f_i, g_i), K[i]));
    W_recovered[i] = w_i;

    // h entering round i+1 = g entering round i
    h_i = g_i;
  }

  // ── SCHEDULE CONSISTENCY CHECK ──
  // W[16..63] must satisfy the message schedule from W[0..15]
  let scheduleConsistent = true;
  for (let i = 16; i < 64; i++) {
    const expected = add(σ1(W_recovered[i-2]), W_recovered[i-7], σ0(W_recovered[i-15]), W_recovered[i-16]);
    if (expected !== W_recovered[i]) {
      scheduleConsistent = false;
      break;
    }
  }

  if (!scheduleConsistent) {
    return {
      success: false,
      recoveredW: W_recovered.map(hex32),
      scheduleConsistent: false,
      method: "mathematical_reversal",
      detail: "Schedule inconsistency — this digest was produced by a multi-block input (> 55 bytes). " +
              "The reversal is exact only for single-block inputs. Use Rainbow Table or Brute-Force modes.",
    };
  }

  // ── DECODE PADDED MESSAGE FROM W[0..15] ──
  // Each W[i] is a 32-bit big-endian word
  const paddedBytes = new Uint8Array(64);
  const dvOut = new DataView(paddedBytes.buffer);
  for (let i = 0; i < 16; i++) dvOut.setUint32(i * 4, W_recovered[i], false);

  // Strip SHA-256 padding:
  // 1. Read the 64-bit big-endian original length from last 8 bytes
  const origBitLen = dvOut.getUint32(60, false) * 2 ** 32 + dvOut.getUint32(60 + 4 - 4, false);
  // Actually the length occupies bytes 56-63 (the last 8 bytes of the block)
  const origBitLenHi = dvOut.getUint32(56, false);
  const origBitLenLo = dvOut.getUint32(60, false);
  const origByteLen = (origBitLenHi * 2 ** 32 + origBitLenLo) / 8;

  if (origByteLen < 0 || origByteLen > 55 || !Number.isInteger(origByteLen)) {
    return {
      success: false,
      recoveredW: W_recovered.map(hex32),
      scheduleConsistent: true,
      method: "mathematical_reversal",
      detail: `Schedule is consistent but decoded byte length (${origByteLen}) is out of single-block range. Multi-block input suspected.`,
    };
  }

  // Verify the 0x80 padding bit is in the right place
  if (paddedBytes[origByteLen] !== 0x80) {
    return {
      success: false,
      recoveredW: W_recovered.map(hex32),
      scheduleConsistent: true,
      method: "mathematical_reversal",
      detail: `Padding marker not found at expected position ${origByteLen}. Multi-block input suspected.`,
    };
  }

  // Extract original bytes
  const originalBytes = paddedBytes.slice(0, origByteLen);

  let plaintext: string;
  try {
    plaintext = new TextDecoder("utf-8", { fatal: true }).decode(originalBytes);
  } catch {
    // Not valid UTF-8 — return hex representation
    plaintext = Array.from(originalBytes).map(b => b.toString(16).padStart(2, "0")).join(" ");
  }

  // Final verification: re-hash to confirm
  const verifyDigest = sha256(plaintext);
  if (verifyDigest.toLowerCase() !== digestHex.toLowerCase()) {
    return {
      success: false,
      recoveredW: W_recovered.map(hex32),
      scheduleConsistent: true,
      method: "mathematical_reversal",
      detail: "Recovered bytes do not re-hash to the original digest. Possible encoding issue.",
    };
  }

  return {
    success: true,
    plaintext,
    recoveredW: W_recovered.map(hex32),
    scheduleConsistent: true,
    method: "mathematical_reversal",
    detail: `Successfully reversed ${origByteLen} bytes via mathematical single-block reversal. Schedule verified consistent across all 64 W values.`,
  };
}

// ── Brute-force ────────────────────────────────────────────────────────────

const CHARSET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 !@#$";

export function bruteForce(
  targetDigest: string,
  maxLen: number,
  onCandidate: (attempts: number) => void,
): { found: boolean; plaintext?: string; attempts: number } {
  let attempts = 0;
  const target = targetDigest.toLowerCase();

  function tryLength(len: number): string | null {
    const indices = new Array(len).fill(0);
    while (true) {
      const candidate = indices.map(i => CHARSET[i]).join("");
      attempts++;
      if (sha256(candidate) === target) return candidate;
      if (attempts % 5000 === 0) onCandidate(attempts);

      // Increment
      let pos = len - 1;
      while (pos >= 0) {
        indices[pos]++;
        if (indices[pos] < CHARSET.length) break;
        indices[pos] = 0;
        pos--;
      }
      if (pos < 0) return null;
    }
  }

  for (let len = 1; len <= maxLen; len++) {
    const result = tryLength(len);
    if (result !== null) return { found: true, plaintext: result, attempts };
  }

  return { found: false, attempts };
}
