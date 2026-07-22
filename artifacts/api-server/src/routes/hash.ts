import { Router, type IRouter } from "express";
import { eq, desc, avg, min, max, sql } from "drizzle-orm";
import { db, rainbowTable } from "@workspace/db";
import {
  AnalyzeHashBody,
  LookupHashBody,
  StoreEntryBody,
  BulkStoreBody,
  CrackHashBody,
} from "@workspace/api-zod";
import { analyzeHash, sha256, reverseHash, bruteForce } from "../lib/sha256.js";

const router: IRouter = Router();

// POST /hash/analyze — full SHA-256 step trace
router.post("/hash/analyze", async (req, res): Promise<void> => {
  const parsed = AnalyzeHashBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const analysis = analyzeHash(parsed.data.text);
  res.json(analysis);
});

// POST /hash/lookup — rainbow table lookup
router.post("/hash/lookup", async (req, res): Promise<void> => {
  const parsed = LookupHashBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const digest = parsed.data.digest.toLowerCase().trim();
  const [entry] = await db
    .select()
    .from(rainbowTable)
    .where(eq(rainbowTable.digest, digest))
    .limit(1);

  if (!entry) {
    res.json({ digest, found: false, plaintext: null, storedAt: null });
    return;
  }

  res.json({
    digest,
    found: true,
    plaintext: entry.plaintext,
    storedAt: entry.createdAt.toISOString(),
  });
});

// POST /hash/store — hash a plaintext and store it
router.post("/hash/store", async (req, res): Promise<void> => {
  const parsed = StoreEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const digest = sha256(parsed.data.plaintext);

  const [existing] = await db
    .select()
    .from(rainbowTable)
    .where(eq(rainbowTable.digest, digest))
    .limit(1);

  if (existing) {
    res.status(201).json({
      id: existing.id,
      plaintext: existing.plaintext,
      digest: existing.digest,
      createdAt: existing.createdAt.toISOString(),
    });
    return;
  }

  const [entry] = await db
    .insert(rainbowTable)
    .values({ plaintext: parsed.data.plaintext, digest })
    .returning();

  res.status(201).json({
    id: entry.id,
    plaintext: entry.plaintext,
    digest: entry.digest,
    createdAt: entry.createdAt.toISOString(),
  });
});

// POST /hash/bulk-store — hash and store a list of words
router.post("/hash/bulk-store", async (req, res): Promise<void> => {
  const parsed = BulkStoreBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  let added = 0;
  let skipped = 0;

  for (const word of parsed.data.words) {
    const digest = sha256(word);
    try {
      await db
        .insert(rainbowTable)
        .values({ plaintext: word, digest })
        .onConflictDoNothing();
      added++;
    } catch {
      skipped++;
    }
  }

  res.status(201).json({ added, skipped, total: parsed.data.words.length });
});

// POST /hash/crack — multi-strategy cracking
router.post("/hash/crack", async (req, res): Promise<void> => {
  const parsed = CrackHashBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const digest = parsed.data.digest.toLowerCase().trim();
  const maxLen = Math.min(Math.max(parsed.data.maxBruteForceLength ?? 3, 1), 5);

  // Strategy 1: Rainbow table
  const [dbEntry] = await db
    .select()
    .from(rainbowTable)
    .where(eq(rainbowTable.digest, digest))
    .limit(1);

  if (dbEntry) {
    res.json({
      digest,
      found: true,
      plaintext: dbEntry.plaintext,
      method: "rainbow_table",
      attemptsChecked: 1,
    });
    return;
  }

  // Strategy 2: Mathematical single-block reversal
  const reversal = reverseHash(digest);
  if (reversal.success && reversal.plaintext !== undefined) {
    // Auto-store the recovered plaintext for future lookups
    try {
      await db
        .insert(rainbowTable)
        .values({ plaintext: reversal.plaintext, digest })
        .onConflictDoNothing();
    } catch { /* ignore */ }

    res.json({
      digest,
      found: true,
      plaintext: reversal.plaintext,
      method: "mathematical_reversal",
      attemptsChecked: 1,
    });
    return;
  }

  // Strategy 3: Brute force
  let totalAttempts = 0;
  const result = bruteForce(digest, maxLen, (n) => { totalAttempts = n; });
  totalAttempts = result.attempts;

  if (result.found && result.plaintext !== undefined) {
    try {
      await db
        .insert(rainbowTable)
        .values({ plaintext: result.plaintext, digest })
        .onConflictDoNothing();
    } catch { /* ignore */ }

    res.json({
      digest,
      found: true,
      plaintext: result.plaintext,
      method: "brute_force",
      attemptsChecked: totalAttempts,
    });
    return;
  }

  res.json({
    digest,
    found: false,
    plaintext: null,
    method: null,
    attemptsChecked: totalAttempts,
  });
});

// GET /hash/entries — list all entries
router.get("/hash/entries", async (_req, res): Promise<void> => {
  const entries = await db
    .select()
    .from(rainbowTable)
    .orderBy(desc(rainbowTable.createdAt))
    .limit(200);

  res.json(
    entries.map(e => ({
      id: e.id,
      plaintext: e.plaintext,
      digest: e.digest,
      createdAt: e.createdAt.toISOString(),
    }))
  );
});

// GET /hash/stats — aggregate stats
router.get("/hash/stats", async (_req, res): Promise<void> => {
  const [stats] = await db
    .select({
      totalEntries: sql<number>`count(*)::int`,
      shortestWord: min(sql<number>`length(${rainbowTable.plaintext})`),
      longestWord: max(sql<number>`length(${rainbowTable.plaintext})`),
      averageLength: avg(sql<number>`length(${rainbowTable.plaintext})`),
    })
    .from(rainbowTable);

  const recentEntries = await db
    .select()
    .from(rainbowTable)
    .orderBy(desc(rainbowTable.createdAt))
    .limit(5);

  res.json({
    totalEntries: stats?.totalEntries ?? 0,
    shortestWord: stats?.shortestWord ?? null,
    longestWord: stats?.longestWord ?? null,
    averageLength: stats?.averageLength ? Number(stats.averageLength) : null,
    recentEntries: recentEntries.map(e => ({
      id: e.id,
      plaintext: e.plaintext,
      digest: e.digest,
      createdAt: e.createdAt.toISOString(),
    })),
  });
});

export default router;
