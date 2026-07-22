import { useState } from "react";
import { useCrackHash } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { HexChip } from "@/components/HexChip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Unlock, CheckCircle2, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { CrackResult } from "@workspace/api-client-react";

export function ReverseEngine() {
  const [digest, setDigest] = useState("");
  const [maxBruteForceLength, setMaxBruteForceLength] = useState(3);
  const [result, setResult] = useState<CrackResult | null>(null);
  const [step, setStep] = useState(0);
  const crackHash = useCrackHash();
  const { toast } = useToast();

  const handleReverse = () => {
    if (!digest.trim()) {
      toast({
        title: "Input required",
        description: "Please enter a SHA-256 digest",
        variant: "destructive",
      });
      return;
    }

    if (!/^[a-fA-F0-9]{64}$/.test(digest.trim())) {
      toast({
        title: "Invalid digest",
        description: "SHA-256 digest must be exactly 64 hexadecimal characters",
        variant: "destructive",
      });
      return;
    }

    setStep(1);
    setResult(null);

    crackHash.mutate(
      { data: { digest: digest.trim(), maxBruteForceLength } },
      {
        onSuccess: (data) => {
          // Simulate step progression
          setTimeout(() => setStep(2), 300);
          setTimeout(() => setStep(3), 600);
          setTimeout(() => setStep(4), 900);
          setTimeout(() => setStep(5), 1200);
          setTimeout(() => {
            setResult(data);
            setStep(0);
          }, 1500);
        },
        onError: (error: any) => {
          setStep(0);
          toast({
            title: "Reversal failed",
            description: error?.message || "Failed to reverse hash",
            variant: "destructive",
          });
        },
      }
    );
  };

  const steps = [
    "Computing final working variables from digest...",
    "Unwinding 64 rounds backwards...",
    "Recovering message schedule W[0..15]...",
    "Checking schedule consistency W[16..63]...",
    "Decoding padded bytes → original text",
  ];

  return (
    <div className="space-y-6">
      {/* Input Section */}
      <Card className="tech-panel">
        <CardHeader>
          <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary">
            Reverse Engine Input
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="input-digest" className="text-muted-foreground">
              SHA-256 Digest (64 hex characters)
            </Label>
            <Input
              id="input-digest"
              data-testid="input-reverse-digest"
              value={digest}
              onChange={(e) => setDigest(e.target.value)}
              placeholder="e.g., e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
              className="font-mono bg-black/30 border-border/50"
            />
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-muted-foreground">
                Max Brute Force Length
              </Label>
              <span className="text-sm font-mono text-primary">
                {maxBruteForceLength}
              </span>
            </div>
            <Slider
              data-testid="slider-brute-force-length"
              value={[maxBruteForceLength]}
              onValueChange={(vals) => setMaxBruteForceLength(vals[0])}
              min={1}
              max={5}
              step={1}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Controls how many characters to try via brute-force (1-5). Higher
              values take exponentially longer.
            </p>
          </div>
          <Button
            onClick={handleReverse}
            disabled={crackHash.isPending}
            className="w-full sm:w-auto"
            data-testid="button-reverse"
          >
            {crackHash.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Reversing...
              </>
            ) : (
              <>
                <Unlock className="w-4 h-4" />
                Attempt Reversal
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Progress Steps */}
      {crackHash.isPending && (
        <Card className="tech-panel">
          <CardHeader>
            <CardTitle className="text-lg font-mono uppercase tracking-wider text-secondary">
              Reversal Progress
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {steps.map((stepText, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 p-3 rounded border ${
                  i + 1 <= step
                    ? "bg-primary/10 border-primary/30"
                    : "bg-black/20 border-border/30"
                }`}
              >
                <div
                  className={`flex items-center justify-center w-6 h-6 rounded-full border-2 ${
                    i + 1 < step
                      ? "border-primary bg-primary text-primary-foreground"
                      : i + 1 === step
                      ? "border-primary animate-pulse"
                      : "border-muted-foreground/30"
                  }`}
                >
                  {i + 1 < step ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <span className="text-xs font-mono">{i + 1}</span>
                  )}
                </div>
                <p
                  className={`text-sm font-mono ${
                    i + 1 <= step ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {stepText}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {result.found ? (
            <Card className="tech-panel border-primary/50">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" />
                    Plaintext Recovered
                  </CardTitle>
                  <Badge className="bg-primary text-primary-foreground">
                    Verified
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-6 bg-black/40 rounded border border-primary/30 glow-box-primary">
                  <p className="text-2xl font-mono text-primary break-all glow-text-primary" data-testid="text-recovered-plaintext">
                    {result.plaintext}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1 uppercase tracking-wider">
                      Method
                    </p>
                    <p className="font-mono text-sm capitalize">
                      {result.method?.replace("_", " ")}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1 uppercase tracking-wider">
                      Attempts Checked
                    </p>
                    <p className="font-mono text-sm">
                      {result.attemptsChecked.toLocaleString()}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="tech-panel border-destructive/50">
              <CardHeader>
                <CardTitle className="text-lg font-mono uppercase tracking-wider text-destructive flex items-center gap-2">
                  <XCircle className="w-5 h-5" />
                  Reversal Failed
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Could not recover plaintext. This could be because:
                </p>
                <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
                  <li>The input was longer than a single block (512 bits)</li>
                  <li>The plaintext wasn't in the rainbow table</li>
                  <li>
                    Brute force limit ({maxBruteForceLength} chars) was too low
                  </li>
                  <li>The digest doesn't correspond to valid UTF-8 text</li>
                </ul>
                <div>
                  <p className="text-xs text-muted-foreground mb-1 uppercase tracking-wider">
                    Attempts Checked
                  </p>
                  <p className="font-mono text-sm">
                    {result.attemptsChecked.toLocaleString()}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Show digest for reference */}
          <Card className="tech-panel">
            <CardHeader>
              <CardTitle className="text-sm font-mono uppercase tracking-wider">
                Analyzed Digest
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-xs text-muted-foreground break-all" data-testid="text-analyzed-digest">
                {result.digest}
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
