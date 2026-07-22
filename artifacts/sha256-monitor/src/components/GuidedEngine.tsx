import { useState, useCallback } from "react";
import { useRunGuidedCrack } from "@workspace/api-client-react";
import type {
  GuidedSamplePair,
  GuidedCrackResult,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Brain,
  CheckCircle2,
  XCircle,
  Loader2,
  Plus,
  Trash2,
  FlaskConical,
  ShieldAlert,
  Unlock,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// ── Default samples from user examples ────────────────────────────────────

const DEFAULT_SAMPLES: GuidedSamplePair[] = [
  { plaintext: "L1,W2,W1|6KMA)49w2wbX-s0w", hash: "e1f22c5b36f7fb58fa1ab733628acf62c398cb9876a2ee371278d7983557c1c6" },
  { plaintext: "W2,W1,L1|x^oNLRnbtO3g$bLR", hash: "fc0d958c46ac950c56f14ccc3382b07a83e98499c8c60f73b0e79c4a1276fc30" },
  { plaintext: "L1,W2,W1|bE=_qr4()@tERwXL", hash: "a961846c79bffeabb669ae942ab1057e893a8b5c9f6a389a7813dec4055d605f" },
  { plaintext: "W2,W1,L1|07+XsSa)(#@Q7HZ$", hash: "753fe8546de7f1e19a01544fa04b8eb3843a8d692d68f9d3ae4a8de2d8517ce3" },
  { plaintext: "W1,W2,L1|HT5ubnbxrhILqV06", hash: "16b60eaee3cf2578a3ddf3ed5349406dad565b9150f569d5dc9a41a90862ad47" },
  { plaintext: "W1,W2,L1|dFWaP38!Zy%eSd35", hash: "a5418521735fca5f9c345693f2846b36cf16e00f631834dc7da4736d4fb6fe90" },
  { plaintext: "W1,W2,L1|)`Y__(SeqzI&Vjsi", hash: "62bebd1064bc2ac045a7d7ad4c17451a0d4187a40954c1c78ed11edeb4d206c7" },
  { plaintext: "L1,W2,W1|jJot7#X-HrqnFPO0", hash: "30a62df04bc5aa49fa70c00bdb47f2ffe5c6f12898087897b8e12f843d9194a2" },
  { plaintext: "W1,L1,W2|tCbSQVC1JKKiAa#+", hash: "c0aa4a06478d9b70891fb97c272c0711c22315d44d1a56f29a81cb996fb3e420" },
  { plaintext: "W1,W2,L1|#A$!yRIdD#L2Rcd5", hash: "38112448716a9c6daf967c965c9c35274d2e879d986cc852375fec3072c75f7d" },
];

// ── Phase header component ────────────────────────────────────────────────

function PhaseHeader({
  number,
  title,
  status,
  children,
}: {
  number: number;
  title: string;
  status: "pending" | "running" | "ok" | "warn" | "error";
  children?: React.ReactNode;
}) {
  const icons = {
    pending: <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30 flex items-center justify-center"><span className="text-xs font-mono text-muted-foreground">{number}</span></div>,
    running: <Loader2 className="w-5 h-5 text-secondary animate-spin" />,
    ok: <CheckCircle2 className="w-5 h-5 text-primary" />,
    warn: <AlertTriangle className="w-5 h-5 text-yellow-500" />,
    error: <XCircle className="w-5 h-5 text-destructive" />,
  };

  const colors = {
    pending: "border-border/30",
    running: "border-secondary/40 bg-secondary/5",
    ok: "border-primary/30 bg-primary/5",
    warn: "border-yellow-500/30 bg-yellow-500/5",
    error: "border-destructive/30 bg-destructive/5",
  };

  return (
    <div className={`rounded-lg border p-4 space-y-3 ${colors[status]}`}>
      <div className="flex items-center gap-3">
        {icons[status]}
        <h3 className="font-mono uppercase tracking-wider text-sm font-semibold">
          Phase {number} — {title}
        </h3>
      </div>
      {children && <div className="pl-8">{children}</div>}
    </div>
  );
}

// ── Sample row ────────────────────────────────────────────────────────────

function SampleRow({
  index,
  sample,
  onChange,
  onRemove,
  canRemove,
}: {
  index: number;
  sample: GuidedSamplePair;
  onChange: (index: number, field: keyof GuidedSamplePair, value: string) => void;
  onRemove: (index: number) => void;
  canRemove: boolean;
}) {
  return (
    <div className="grid grid-cols-[auto_1fr_1fr_auto] gap-2 items-start">
      <span className="text-xs font-mono text-muted-foreground mt-2.5 w-5 text-right">
        {index + 1}
      </span>
      <div className="space-y-1">
        {index === 0 && (
          <Label className="text-xs text-muted-foreground">Plaintext</Label>
        )}
        <Input
          value={sample.plaintext}
          onChange={(e) => onChange(index, "plaintext", e.target.value)}
          placeholder="e.g. L1,W2,W1|6KMA)49w2wbX"
          className="font-mono text-xs bg-black/30 border-border/40 h-8"
        />
      </div>
      <div className="space-y-1">
        {index === 0 && (
          <Label className="text-xs text-muted-foreground">SHA-256 Hash</Label>
        )}
        <Input
          value={sample.hash}
          onChange={(e) => onChange(index, "hash", e.target.value)}
          placeholder="64-char hex digest"
          className="font-mono text-xs bg-black/30 border-border/40 h-8"
        />
      </div>
      <button
        onClick={() => onRemove(index)}
        disabled={!canRemove}
        className="mt-[22px] disabled:opacity-30 text-muted-foreground hover:text-destructive transition-colors"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────

export function GuidedEngine() {
  const [targetHash, setTargetHash] = useState("");
  const [samples, setSamples] = useState<GuidedSamplePair[]>([
    { plaintext: "", hash: "" },
    { plaintext: "", hash: "" },
    { plaintext: "", hash: "" },
  ]);
  const [result, setResult] = useState<GuidedCrackResult | null>(null);
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [showPrefixes, setShowPrefixes] = useState(false);

  const guidedCrack = useRunGuidedCrack();
  const { toast } = useToast();

  // ── Sample management ──

  const updateSample = useCallback(
    (index: number, field: keyof GuidedSamplePair, value: string) => {
      setSamples((prev) => {
        const next = [...prev];
        next[index] = { ...next[index]!, [field]: value };
        return next;
      });
    },
    []
  );

  const addSample = () => {
    if (samples.length < 10) setSamples((prev) => [...prev, { plaintext: "", hash: "" }]);
  };

  const removeSample = (index: number) => {
    setSamples((prev) => prev.filter((_, i) => i !== index));
  };

  const loadDefaults = () => {
    setSamples(DEFAULT_SAMPLES);
    toast({ title: "Samples loaded", description: "10 example sample pairs loaded." });
  };

  const parseBulkPaste = () => {
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const pairs: GuidedSamplePair[] = [];
    for (let i = 0; i < lines.length - 1; i++) {
      const a = lines[i]!;
      const b = lines[i + 1]!;
      if (/^[a-fA-F0-9]{64}$/.test(b) && !/^[a-fA-F0-9]{64}$/.test(a)) {
        pairs.push({ plaintext: a, hash: b });
        i++; // skip next line (already consumed as hash)
      } else if (/^[a-fA-F0-9]{64}$/.test(a) && !/^[a-fA-F0-9]{64}$/.test(b)) {
        pairs.push({ plaintext: b, hash: a });
        i++;
      }
    }

    if (pairs.length === 0) {
      toast({
        title: "Couldn't parse samples",
        description: "Expected alternating lines of plaintext and 64-char hash.",
        variant: "destructive",
      });
      return;
    }

    setSamples(pairs.slice(0, 10));
    setShowBulkPaste(false);
    setBulkText("");
    toast({ title: `${pairs.length} sample${pairs.length > 1 ? "s" : ""} parsed` });
  };

  // ── Submit ──

  const handleRun = () => {
    if (!targetHash.trim()) {
      toast({ title: "Target hash required", variant: "destructive" });
      return;
    }
    if (!/^[a-fA-F0-9]{64}$/.test(targetHash.trim())) {
      toast({ title: "Target must be 64 hex chars", variant: "destructive" });
      return;
    }

    const validSamples = samples.filter(
      (s) => s.plaintext.trim() && /^[a-fA-F0-9]{64}$/.test(s.hash.trim())
    );
    if (validSamples.length === 0) {
      toast({
        title: "No valid samples",
        description: "Provide at least one sample with a plaintext and 64-char hash.",
        variant: "destructive",
      });
      return;
    }

    setResult(null);
    guidedCrack.mutate(
      {
        data: {
          target: targetHash.trim(),
          samples: validSamples.map((s) => ({
            plaintext: s.plaintext.trim(),
            hash: s.hash.trim(),
          })),
        },
      },
      {
        onSuccess: (data) => setResult(data),
        onError: (err: any) => {
          toast({
            title: "Guided analysis failed",
            description: err?.message ?? "Unknown error",
            variant: "destructive",
          });
        },
      }
    );
  };

  // ── Derived state for phases ──

  const isPending = guidedCrack.isPending;

  const validationStatus = result
    ? result.validSampleCount === result.sampleValidation.length
      ? "ok"
      : result.validSampleCount > 0
      ? "warn"
      : "error"
    : isPending
    ? "running"
    : "pending";

  const patternStatus = result
    ? result.patternAnalysis.charsetSize > 0
      ? "ok"
      : "warn"
    : isPending
    ? "running"
    : "pending";

  const recoveryStatus = result
    ? result.sampleRecovery.every((s) => s.patternMatches)
      ? "ok"
      : result.sampleRecovery.some((s) => s.patternMatches)
      ? "warn"
      : "error"
    : isPending
    ? "running"
    : "pending";

  const searchStatus = result
    ? result.guidedSearchResult.status === "found"
      ? "ok"
      : result.guidedSearchResult.status === "infeasible"
      ? "warn"
      : "error"
    : isPending
    ? "running"
    : "pending";

  return (
    <div className="space-y-6">
      {/* ── Target hash ── */}
      <Card className="tech-panel">
        <CardHeader>
          <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary flex items-center gap-2">
            <Brain className="w-5 h-5" />
            Guided Pattern Engine
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Provide known plaintext→hash sample pairs so the engine can learn the input
            format, then attack the target hash with constrained pattern-guided search.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-muted-foreground">Target Hash to Recover</Label>
            <Input
              value={targetHash}
              onChange={(e) => setTargetHash(e.target.value)}
              placeholder="Paste the 64-char SHA-256 hash you want to crack"
              className="font-mono bg-black/30 border-border/50"
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Sample pairs ── */}
      <Card className="tech-panel">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base font-mono uppercase tracking-wider">
              Training Samples ({samples.length}/10)
            </CardTitle>
            <div className="flex gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                className="text-xs"
                onClick={() => setShowBulkPaste(!showBulkPaste)}
              >
                <ClipboardPaste className="w-3 h-3 mr-1" />
                Bulk Paste
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-xs"
                onClick={loadDefaults}
              >
                Load Examples
              </Button>
            </div>
          </div>
          <CardDescription className="text-muted-foreground text-xs">
            Each sample should be a plaintext you already know and its SHA-256 hash — the
            engine learns what format to expect from these pairs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {showBulkPaste && (
            <div className="space-y-2 p-3 bg-black/20 rounded border border-border/30">
              <Label className="text-xs text-muted-foreground">
                Paste alternating lines: plaintext then hash (up to 10 pairs)
              </Label>
              <Textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={"L1,W2,W1|6KMA)49w2wbX-s0w\ne1f22c5b36f7fb58fa1ab733628acf62c398cb9876a2ee371278d7983557c1c6\n..."}
                className="font-mono text-xs bg-black/30 border-border/40 min-h-[120px]"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={parseBulkPaste} className="text-xs">
                  Parse
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowBulkPaste(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {samples.map((s, i) => (
              <SampleRow
                key={i}
                index={i}
                sample={s}
                onChange={updateSample}
                onRemove={removeSample}
                canRemove={samples.length > 1}
              />
            ))}
          </div>

          {samples.length < 10 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={addSample}
              className="text-xs text-muted-foreground"
            >
              <Plus className="w-3 h-3 mr-1" />
              Add sample
            </Button>
          )}
        </CardContent>
      </Card>

      {/* ── Run button ── */}
      <Button
        onClick={handleRun}
        disabled={isPending}
        className="w-full sm:w-auto"
      >
        {isPending ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Analysing...
          </>
        ) : (
          <>
            <FlaskConical className="w-4 h-4" />
            Run Guided Analysis
          </>
        )}
      </Button>

      {/* ── Results ── */}
      {(isPending || result) && (
        <div className="space-y-3">
          {/* Phase 1 — Sample Validation & Training */}
          <PhaseHeader
            number={1}
            title="Sample Validation & Training"
            status={validationStatus}
          >
            {result && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-3 text-xs">
                  <span className="text-muted-foreground">
                    <span className="text-primary font-mono font-semibold">{result.validSampleCount}</span>
                    {" "}of {result.sampleValidation.length} samples verified
                  </span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">
                    <span className="text-secondary font-mono font-semibold">{result.samplesStoredCount}</span>
                    {" "}new entries stored in rainbow table
                  </span>
                  {result.samplesStoredCount > 0 && (
                    <>
                      <span className="text-muted-foreground">·</span>
                      <span className="text-xs text-secondary">target lookup re-checked after training</span>
                    </>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-1">
                  {result.sampleValidation.map((sv) => (
                    <div
                      key={sv.index}
                      className={`flex items-start gap-2 p-2 rounded text-xs font-mono ${
                        sv.valid
                          ? "bg-primary/10 border border-primary/20"
                          : "bg-destructive/10 border border-destructive/20"
                      }`}
                    >
                      {sv.valid ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-destructive mt-0.5 shrink-0" />
                      )}
                      <span className="text-foreground truncate">{sv.plaintext}</span>
                      {!sv.valid && (
                        <Badge variant="destructive" className="text-[10px] ml-auto shrink-0">
                          hash mismatch
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </PhaseHeader>

          {/* Phase 2 — Pattern Analysis */}
          <PhaseHeader
            number={2}
            title="Pattern Analysis"
            status={patternStatus}
          >
            {result && result.patternAnalysis.charsetSize > 0 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <Stat
                    label="Length"
                    value={
                      result.patternAnalysis.consistentLength
                        ? `${result.patternAnalysis.targetLength} chars (consistent)`
                        : `${result.patternAnalysis.lengths.join(", ")} chars (variable)`
                    }
                    highlight={result.patternAnalysis.consistentLength}
                  />
                  <Stat
                    label="Charset size"
                    value={`${result.patternAnalysis.charsetSize} chars`}
                    highlight
                  />
                  <Stat
                    label="Separator"
                    value={
                      result.patternAnalysis.hasSeparator
                        ? `"${result.patternAnalysis.separator}" at position ${result.patternAnalysis.separatorPosition}`
                        : "None detected"
                    }
                    highlight={result.patternAnalysis.hasSeparator}
                  />
                  <Stat label="Body length" value={result.patternAnalysis.bodyLength !== null ? `${result.patternAnalysis.bodyLength} chars` : "Variable"} />
                  <Stat label="Body charset" value={`${result.patternAnalysis.bodyCharsetSize} chars`} highlight />
                  <Stat
                    label="Composition"
                    value={`${result.patternAnalysis.charClasses.uppercase}% UP · ${result.patternAnalysis.charClasses.lowercase}% low · ${result.patternAnalysis.charClasses.digit}% dig · ${result.patternAnalysis.charClasses.special}% sym`}
                  />
                </div>

                {result.patternAnalysis.prefixVariants.length > 0 && (
                  <div className="space-y-1">
                    <button
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      onClick={() => setShowPrefixes(!showPrefixes)}
                    >
                      {showPrefixes ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      {result.patternAnalysis.prefixVariants.length} prefix variant{result.patternAnalysis.prefixVariants.length > 1 ? "s" : ""} detected
                    </button>
                    {showPrefixes && (
                      <div className="flex flex-wrap gap-1 pl-4">
                        {result.patternAnalysis.prefixVariants.map((v) => (
                          <Badge key={v} variant="outline" className="font-mono text-[10px]">
                            {v}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <Separator className="opacity-30" />

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Search Space</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2 rounded bg-black/30 border border-border/30">
                      <span className="text-muted-foreground">Unconstrained: </span>
                      <span className="text-foreground">{result.patternAnalysis.estimatedFullSearchSpace}</span>
                    </div>
                    <div className={`p-2 rounded border ${result.patternAnalysis.searchFeasible ? "bg-primary/10 border-primary/30" : "bg-black/30 border-border/30"}`}>
                      <span className="text-muted-foreground">Pattern-constrained: </span>
                      <span className={result.patternAnalysis.searchFeasible ? "text-primary" : "text-foreground"}>
                        {result.patternAnalysis.constrainedSearchSpace}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Reduction: {result.patternAnalysis.reductionFactor}
                  </p>
                </div>
              </div>
            )}
          </PhaseHeader>

          {/* Phase 3 — Sample Recovery Verification */}
          <PhaseHeader
            number={3}
            title="Sample Recovery Verification"
            status={recoveryStatus}
          >
            {result && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Confirming all valid samples match the detected pattern — proves the engine
                  understands the format before attacking the target.
                </p>
                <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-1">
                  {result.sampleRecovery.map((sr) => (
                    <div
                      key={sr.index}
                      className={`flex items-center gap-2 p-2 rounded text-xs font-mono ${
                        sr.patternMatches
                          ? "bg-primary/10 border border-primary/20"
                          : "bg-yellow-500/10 border border-yellow-500/20"
                      }`}
                    >
                      {sr.patternMatches ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                      )}
                      <span className="truncate text-foreground">{sr.expectedPlaintext}</span>
                      <div className="ml-auto flex gap-1 shrink-0">
                        {sr.rainbowFound && (
                          <Badge className="bg-secondary/20 text-secondary text-[10px]">in rainbow</Badge>
                        )}
                        <Badge
                          variant={sr.patternMatches ? "outline" : "destructive"}
                          className="text-[10px]"
                        >
                          {sr.status === "verified" ? "✓ verified" : "pattern mismatch"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </PhaseHeader>

          {/* Phase 4 — Guided Search */}
          <PhaseHeader
            number={4}
            title="Guided Search"
            status={searchStatus}
          >
            {result && (
              <div className="space-y-3">
                {result.guidedSearchResult.status === "found" ? (
                  <div className="space-y-3">
                    <div className="p-5 bg-black/40 rounded border border-primary/40 glow-box-primary">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
                        Recovered Plaintext
                      </p>
                      <p className="text-xl font-mono text-primary break-all glow-text-primary">
                        {result.guidedSearchResult.plaintext}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <Stat label="Method" value={result.guidedSearchResult.method?.replace(/_/g, " ") ?? "—"} highlight />
                      <Stat label="Attempts" value={result.guidedSearchResult.attemptsChecked.toLocaleString()} />
                    </div>
                    <p className="text-xs text-muted-foreground font-mono">
                      {result.guidedSearchResult.message}
                    </p>
                  </div>
                ) : result.guidedSearchResult.status === "infeasible" ? (
                  <div className="space-y-2">
                    <div className="flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded">
                      <ShieldAlert className="w-4 h-4 text-yellow-500 mt-0.5 shrink-0" />
                      <div className="space-y-1">
                        <p className="text-sm font-mono text-yellow-400">Pattern Identified — Search Space Too Large</p>
                        <p className="text-xs text-muted-foreground">
                          {result.guidedSearchResult.message}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      The engine has fully learned the format. To crack this hash you would need a
                      distributed GPU cluster, a purpose-built ASIC array, or a rainbow table that
                      was pre-computed for this exact charset and length.
                    </p>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded">
                    <XCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-mono text-destructive">Not Found</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {result.guidedSearchResult.message}
                      </p>
                      {result.guidedSearchResult.attemptsChecked > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {result.guidedSearchResult.attemptsChecked.toLocaleString()} candidates checked
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </PhaseHeader>
        </div>
      )}
    </div>
  );
}

// ── Small stat display ────────────────────────────────────────────────────

function Stat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`text-xs font-mono ${highlight ? "text-primary" : "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}
