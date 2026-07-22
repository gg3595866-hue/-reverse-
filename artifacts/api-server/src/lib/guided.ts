/**
 * Guided Pattern Learning Engine
 *
 * Takes known sample plaintext→hash pairs, extracts structural patterns
 * (charset, length, separator, prefix variants), then runs a pattern-constrained
 * search against a target hash — dramatically reducing the search space vs.
 * unconstrained brute force.
 *
 * Workflow:
 *   1. Validate each sample by re-hashing its plaintext
 *   2. Analyse structure across all valid samples
 *   3. Verify samples match the detected pattern
 *   4. Attack the target using pattern constraints
 */

import { sha256 } from './sha256.js';

// ── Types ──────────────────────────────────────────────────────────────────

export interface SamplePair {
  plaintext: string;
  hash: string;
}

export interface SampleValidation {
  index: number;
  plaintext: string;
  hash: string;
  valid: boolean;
  recomputedHash: string;
}

export interface PatternAnalysis {
  lengths: number[];
  consistentLength: boolean;
  targetLength: number | null;

  charset: string;
  charsetSize: number;

  hasSeparator: boolean;
  separator: string | null;
  separatorPosition: number | null;
  prefixVariants: string[];
  bodyLength: number | null;
  bodyLengths: number[];
  bodyCharset: string;
  bodyCharsetSize: number;

  charClasses: {
    uppercase: number;
    lowercase: number;
    digit: number;
    special: number;
  };

  estimatedFullSearchSpace: string;
  constrainedSearchSpace: string;
  reductionFactor: string;
  searchFeasible: boolean;
  feasibleNote: string;
}

export interface SampleRecoveryResult {
  index: number;
  hash: string;
  expectedPlaintext: string;
  patternMatches: boolean;
  rainbowFound: boolean;
  reversalSuccess: boolean;
  reversalPlaintext: string | null;
  status: 'verified' | 'pattern_mismatch';
}

export interface GuidedSearchResult {
  targetHash: string;
  found: boolean;
  plaintext: string | null;
  method: string | null;
  attemptsChecked: number;
  status: 'found' | 'not_found' | 'infeasible';
  message: string;
  reversalAttempted: boolean;
  reversalDetail: string | null;
}

export interface GuidedCrackResult {
  sampleValidation: SampleValidation[];
  validSampleCount: number;
  patternAnalysis: PatternAnalysis;
  sampleRecovery: SampleRecoveryResult[];
  guidedSearchResult: GuidedSearchResult;
}

// ── Helpers ────────────────────────────────────────────────────────────────

const CANDIDATE_SEPARATORS = ['|', ':', '/', '\\', '@', '~', '=', ';'];

function detectSeparator(
  plaintexts: string[],
): { separator: string | null; position: number | null } {
  for (const sep of CANDIDATE_SEPARATORS) {
    const positions = plaintexts.map(p => p.indexOf(sep));
    if (
      positions.every(pos => pos !== -1) &&
      new Set(positions).size === 1 &&
      positions[0]! > 0
    ) {
      return { separator: sep, position: positions[0]! };
    }
  }
  return { separator: null, position: null };
}

function buildCharset(texts: string[]): string {
  const chars = new Set<string>();
  for (const t of texts) for (const c of t) chars.add(c);
  return [...chars].sort().join('');
}

function charClassBreakdown(text: string): PatternAnalysis['charClasses'] {
  const total = text.length;
  if (total === 0) return { uppercase: 0, lowercase: 0, digit: 0, special: 0 };
  let up = 0, low = 0, dig = 0, spec = 0;
  for (const c of text) {
    if (c >= 'A' && c <= 'Z') up++;
    else if (c >= 'a' && c <= 'z') low++;
    else if (c >= '0' && c <= '9') dig++;
    else spec++;
  }
  return {
    uppercase: Math.round((up / total) * 100),
    lowercase: Math.round((low / total) * 100),
    digit: Math.round((dig / total) * 100),
    special: Math.round((spec / total) * 100),
  };
}

function formatSearchSpace(charsetSize: number, length: number): string {
  if (charsetSize <= 1 || length <= 0) return '1 combination (trivial)';
  const log10 = length * Math.log10(charsetSize);
  if (log10 > 100)
    return `~10^${Math.round(log10)} (astronomically infeasible — heat death of universe)`;
  if (log10 > 30)
    return `~10^${Math.round(log10)} (infeasible — centuries of compute)`;
  if (log10 > 15)
    return `~10^${Math.round(log10)} (infeasible — beyond single machine)`;
  if (log10 > 8) {
    const val = Math.pow(10, log10);
    return `~${(val / 1e9).toFixed(1)}B (marginal — minutes to hours)`;
  }
  const val = Math.round(Math.pow(10, log10));
  if (val > 1e6) return `~${(val / 1e6).toFixed(1)}M (feasible — seconds)`;
  return `~${val.toLocaleString()} (fast — milliseconds)`;
}

const MAX_FEASIBLE_LOG10 = 8; // 100M ops

function isFeasible(charsetSize: number, length: number): boolean {
  if (charsetSize <= 0 || length <= 0) return false;
  return length * Math.log10(charsetSize) <= MAX_FEASIBLE_LOG10;
}

// ── Step 1: Validate samples ───────────────────────────────────────────────

export function validateSamples(samples: SamplePair[]): SampleValidation[] {
  return samples.map((s, i) => {
    const recomputedHash = sha256(s.plaintext);
    const valid =
      recomputedHash.toLowerCase() === s.hash.toLowerCase().trim();
    return {
      index: i,
      plaintext: s.plaintext,
      hash: s.hash.toLowerCase().trim(),
      valid,
      recomputedHash,
    };
  });
}

// ── Step 2: Analyse pattern ────────────────────────────────────────────────

export function analyzePattern(validated: SampleValidation[]): PatternAnalysis {
  const valid = validated.filter(s => s.valid);
  const plaintexts = valid.map(s => s.plaintext);

  if (plaintexts.length === 0) {
    return {
      lengths: [],
      consistentLength: false,
      targetLength: null,
      charset: '',
      charsetSize: 0,
      hasSeparator: false,
      separator: null,
      separatorPosition: null,
      prefixVariants: [],
      bodyLength: null,
      bodyLengths: [],
      bodyCharset: '',
      bodyCharsetSize: 0,
      charClasses: { uppercase: 0, lowercase: 0, digit: 0, special: 0 },
      estimatedFullSearchSpace: 'unknown',
      constrainedSearchSpace: 'unknown',
      reductionFactor: 'unknown',
      searchFeasible: false,
      feasibleNote: 'No valid samples to analyse',
    };
  }

  const lengths = [...new Set(plaintexts.map(p => p.length))].sort(
    (a, b) => a - b,
  );
  const consistentLength = lengths.length === 1;
  const targetLength = consistentLength ? lengths[0]! : null;
  const fullCharset = buildCharset(plaintexts);

  // Separator detection
  const { separator, position: sepPos } = detectSeparator(plaintexts);

  let prefixVariants: string[] = [];
  let bodyLength: number | null = null;
  let bodyCharset = fullCharset;
  let bodyCharsetSize = fullCharset.length;
  let analysisLength: number;

  let allBodyLengths: number[] = [];

  if (separator && sepPos !== null) {
    prefixVariants = [
      ...new Set(plaintexts.map(p => p.slice(0, sepPos))),
    ].sort();
    const bodies = plaintexts.map(p => p.slice(sepPos + 1));
    allBodyLengths = [...new Set(bodies.map(b => b.length))].sort((a, b) => a - b);
    bodyLength = allBodyLengths.length === 1 ? allBodyLengths[0]! : null;
    bodyCharset = buildCharset(bodies);
    bodyCharsetSize = bodyCharset.length;
    analysisLength = bodyLength ?? (targetLength ? targetLength - sepPos - 1 : 8);
  } else {
    analysisLength = targetLength ?? (plaintexts[0]?.length ?? 8);
  }

  // Character class breakdown on the variable (body) part
  const analysisText =
    separator && sepPos !== null
      ? plaintexts.map(p => p.slice(sepPos + 1)).join('')
      : plaintexts.join('');
  const charClasses = charClassBreakdown(analysisText);

  // Search space estimates
  const estimatedFullSearchSpace = formatSearchSpace(95, analysisLength); // 95 printable ASCII
  const constrainedSearchSpace = formatSearchSpace(bodyCharsetSize, analysisLength);

  const fullLog = analysisLength * Math.log10(95);
  const constrainedLog =
    bodyCharsetSize > 1 ? analysisLength * Math.log10(bodyCharsetSize) : 0;
  const reduction = fullLog - constrainedLog;
  const reductionFactor =
    reduction >= 1
      ? `${reduction.toFixed(1)} orders of magnitude smaller (${Math.round(reduction / fullLog * 100)}% reduction in exponent)`
      : 'Minimal reduction — charset is nearly full ASCII';

  // Feasibility check: TOTAL work = prefixVariants.length × charsetSize^bodyLength
  // Must account for all prefix variants to avoid underestimating CPU cost.
  const nPrefixes = Math.max(prefixVariants.length, 1);
  const totalLog10 =
    (bodyCharsetSize > 1 ? analysisLength * Math.log10(bodyCharsetSize) : 0) +
    (nPrefixes > 1 ? Math.log10(nPrefixes) : 0);
  const searchFeasible = totalLog10 <= MAX_FEASIBLE_LOG10;

  let feasibleNote: string;
  if (searchFeasible) {
    const prefixNote =
      separator && prefixVariants.length > 0
        ? ` across ${prefixVariants.length} prefix variant${prefixVariants.length > 1 ? 's' : ''}`
        : '';
    feasibleNote = `Pattern-constrained search is feasible${prefixNote} — running now`;
  } else {
    if (separator && sepPos !== null) {
      feasibleNote =
        `Body is ${analysisLength} chars × ${bodyCharsetSize}-char charset ` +
        `× ${prefixVariants.length} prefix variant${prefixVariants.length > 1 ? 's' : ''} ` +
        `≈ 10^${Math.round(totalLog10)} total combinations — infeasible on a single machine. ` +
        `Pattern is fully identified; a distributed cluster or GPU array could attack this.`;
    } else {
      feasibleNote =
        `Input is ${analysisLength} chars × ${bodyCharsetSize}-char charset ≈ 10^${Math.round(totalLog10)} combinations — infeasible for single-machine brute force.`;
    }
  }

  return {
    lengths,
    consistentLength,
    targetLength,
    charset: fullCharset,
    charsetSize: fullCharset.length,
    hasSeparator: separator !== null,
    separator,
    separatorPosition: sepPos,
    prefixVariants,
    bodyLength,
    bodyLengths: allBodyLengths,
    bodyCharset,
    bodyCharsetSize,
    charClasses,
    estimatedFullSearchSpace,
    constrainedSearchSpace,
    reductionFactor,
    searchFeasible,
    feasibleNote,
  };
}

// ── Step 3: Verify samples against pattern ─────────────────────────────────

export function verifySamplesAgainstPattern(
  validated: SampleValidation[],
  pattern: PatternAnalysis,
  rainbowHits: Set<string>,
): SampleRecoveryResult[] {
  return validated.map((s, i) => {
    if (!s.valid) {
      return {
        index: i,
        hash: s.hash,
        expectedPlaintext: s.plaintext,
        patternMatches: false,
        rainbowFound: false,
        status: 'pattern_mismatch' as const,
      };
    }

    let patternMatches = true;

    // Length check
    if (pattern.targetLength !== null && s.plaintext.length !== pattern.targetLength) {
      patternMatches = false;
    }

    // Separator position check
    if (
      pattern.hasSeparator &&
      pattern.separator &&
      pattern.separatorPosition !== null
    ) {
      const sepIdx = s.plaintext.indexOf(pattern.separator);
      if (sepIdx !== pattern.separatorPosition) patternMatches = false;
    }

    // Prefix must be one of the known variants
    if (
      pattern.hasSeparator &&
      pattern.separator &&
      pattern.separatorPosition !== null &&
      pattern.prefixVariants.length > 0
    ) {
      const prefix = s.plaintext.slice(0, pattern.separatorPosition);
      if (!pattern.prefixVariants.includes(prefix)) patternMatches = false;
    }

    return {
      index: i,
      hash: s.hash,
      expectedPlaintext: s.plaintext,
      patternMatches,
      rainbowFound: rainbowHits.has(s.hash.toLowerCase()),
      status: (patternMatches ? 'verified' : 'pattern_mismatch') as
        | 'verified'
        | 'pattern_mismatch',
    };
  });
}

// ── Step 4: Guided search ──────────────────────────────────────────────────

const GUIDED_MAX_ATTEMPTS = 100_000_000; // 100M safety cap

function constrainedBruteForce(
  targetDigest: string,
  prefix: string,
  bodyLength: number,
  charset: string,
): { found: boolean; plaintext: string | null; attemptsChecked: number } {
  const chars = [...charset];
  const n = chars.length;
  if (n === 0 || bodyLength <= 0) {
    // Try the prefix alone
    if (sha256(prefix) === targetDigest)
      return { found: true, plaintext: prefix, attemptsChecked: 1 };
    return { found: false, plaintext: null, attemptsChecked: 1 };
  }

  const indices = new Array<number>(bodyLength).fill(0);
  let attempts = 0;

  while (true) {
    const body = indices.map(i => chars[i]).join('');
    const candidate = prefix + body;
    attempts++;

    if (sha256(candidate) === targetDigest)
      return { found: true, plaintext: candidate, attemptsChecked: attempts };

    if (attempts >= GUIDED_MAX_ATTEMPTS)
      return { found: false, plaintext: null, attemptsChecked: attempts };

    // Increment
    let pos = bodyLength - 1;
    while (pos >= 0) {
      indices[pos]!++;
      if (indices[pos]! < n) break;
      indices[pos] = 0;
      pos--;
    }
    if (pos < 0) break;
  }

  return { found: false, plaintext: null, attemptsChecked: attempts };
}

export function guidedSearch(
  targetDigest: string,
  pattern: PatternAnalysis,
  rainbowFound: boolean,
  rainbowPlaintext: string | null,
): GuidedSearchResult {
  const target = targetDigest.toLowerCase();

  if (rainbowFound && rainbowPlaintext !== null) {
    return {
      targetHash: target,
      found: true,
      plaintext: rainbowPlaintext,
      method: 'rainbow_table',
      attemptsChecked: 1,
      status: 'found',
      message: 'Found in rainbow table',
    };
  }

  if (!pattern.searchFeasible) {
    return {
      targetHash: target,
      found: false,
      plaintext: null,
      method: null,
      attemptsChecked: 0,
      status: 'infeasible',
      message: pattern.feasibleNote,
    };
  }

  let totalAttempts = 0;

  if (
    pattern.hasSeparator &&
    pattern.separator &&
    pattern.separatorPosition !== null
  ) {
    // Try each known prefix variant × each known body length
    const prefixes =
      pattern.prefixVariants.length > 0 ? pattern.prefixVariants : [''];
    // bodyLengths covers all lengths observed across samples; fall back to bodyLength if set
    const lengths: number[] =
      pattern.bodyLengths.length > 0
        ? pattern.bodyLengths
        : pattern.bodyLength !== null
          ? [pattern.bodyLength]
          : [];

    for (const bodyLen of lengths) {
      for (const prefix of prefixes) {
        const fullPrefix = prefix + pattern.separator;
        const result = constrainedBruteForce(
          target,
          fullPrefix,
          bodyLen,
          pattern.bodyCharset,
        );
        totalAttempts += result.attemptsChecked;

        if (result.found && result.plaintext !== null) {
          return {
            targetHash: target,
            found: true,
            plaintext: result.plaintext,
            method: 'guided_pattern_search',
            attemptsChecked: totalAttempts,
            status: 'found',
            message:
              `Recovered via pattern-constrained search — ` +
              `prefix "${prefix}${pattern.separator}", ` +
              `body ${bodyLen} chars, ` +
              `${pattern.bodyCharsetSize}-char charset`,
          };
        }
      }
    }
  } else {
    // No separator — constrained brute force of full string.
    // Try each observed length (or the consistent length if there is one).
    const lengths: number[] =
      pattern.lengths.length > 0
        ? pattern.lengths
        : pattern.targetLength !== null
          ? [pattern.targetLength]
          : [];

    if (lengths.length === 0) {
      return {
        targetHash: target,
        found: false,
        plaintext: null,
        method: null,
        attemptsChecked: 0,
        status: 'infeasible',
        message: 'No valid samples to infer input length from.',
      };
    }

    for (const length of lengths) {
      const result = constrainedBruteForce(target, '', length, pattern.charset);
      totalAttempts += result.attemptsChecked;

      if (result.found && result.plaintext !== null) {
        return {
          targetHash: target,
          found: true,
          plaintext: result.plaintext,
          method: 'guided_pattern_search',
          attemptsChecked: totalAttempts,
          status: 'found',
          message: `Recovered via constrained search — ${length} chars, ${pattern.charsetSize}-char charset`,
        };
      }
    }
  }

  return {
    targetHash: target,
    found: false,
    plaintext: null,
    method: null,
    attemptsChecked: totalAttempts,
    status: 'not_found',
    message:
      `Exhausted all pattern-constrained candidates ` +
      `(${totalAttempts.toLocaleString()} attempts) — target not in constrained search space.`,
  };
}
