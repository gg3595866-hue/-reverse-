import { useState } from "react";
import { useAnalyzeHash } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { HexChip } from "@/components/HexChip";
import { Loader2, Play } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { HashAnalysis } from "@workspace/api-client-react";

export function HashMonitor() {
  const [inputText, setInputText] = useState("");
  const [analysis, setAnalysis] = useState<HashAnalysis | null>(null);
  const analyzeHash = useAnalyzeHash();
  const { toast } = useToast();

  const handleAnalyze = () => {
    if (!inputText.trim()) {
      toast({
        title: "Input required",
        description: "Please enter text to analyze",
        variant: "destructive",
      });
      return;
    }

    analyzeHash.mutate(
      { data: { text: inputText } },
      {
        onSuccess: (data) => {
          setAnalysis(data);
        },
        onError: (error: any) => {
          toast({
            title: "Analysis failed",
            description: error?.message || "Failed to analyze hash",
            variant: "destructive",
          });
        },
      }
    );
  };

  const getVarColor = (varName: string) => {
    const colors: Record<string, string> = {
      a: "text-red-400",
      b: "text-orange-400",
      c: "text-yellow-400",
      d: "text-green-400",
      e: "text-cyan-400",
      f: "text-blue-400",
      g: "text-purple-400",
      h: "text-pink-400",
    };
    return colors[varName] || "text-foreground";
  };

  return (
    <div className="space-y-6">
      {/* Input Section */}
      <Card className="tech-panel">
        <CardHeader>
          <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary">
            Input Text
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="input-text" className="text-muted-foreground">
              Enter text to analyze
            </Label>
            <Textarea
              id="input-text"
              data-testid="input-analyze-text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type or paste text here..."
              className="min-h-[120px] font-mono bg-black/30 border-border/50"
            />
          </div>
          <Button
            onClick={handleAnalyze}
            disabled={analyzeHash.isPending}
            className="w-full sm:w-auto"
            data-testid="button-analyze"
          >
            {analyzeHash.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Analyze
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {analyzeHash.isPending && (
        <Card className="tech-panel">
          <CardContent className="py-12 flex items-center justify-center">
            <div className="text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
              <p className="text-sm text-muted-foreground font-mono">
                Computing hash trace...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {analysis && (
        <div className="space-y-6">
          {/* Input Section Details */}
          <Card className="tech-panel">
            <CardHeader>
              <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary">
                Input Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">
                    Original Length
                  </p>
                  <p className="font-mono text-sm">
                    {analysis.inputLengthBits} bits
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">
                    Padded Length
                  </p>
                  <p className="font-mono text-sm">
                    {analysis.paddedLengthBits} bits ({analysis.totalBlocks}{" "}
                    block{analysis.totalBlocks > 1 ? "s" : ""})
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">
                  Padding Explanation
                </p>
                <p className="text-sm text-foreground/90">
                  {analysis.paddingExplanation}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">
                  Bit Representation (first 256 bits)
                </p>
                <ScrollArea className="h-20 w-full">
                  <p className="font-mono text-xs break-all text-primary/80">
                    {analysis.inputBits}
                  </p>
                </ScrollArea>
              </div>
            </CardContent>
          </Card>

          {/* Init Constants */}
          <Card className="tech-panel">
            <CardHeader>
              <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary">
                Initial Hash Values (H0-H7)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {analysis.initHashValues.map((val, i) => (
                  <HexChip key={i} label={`H${i}`} value={val} />
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Blocks */}
          {analysis.blocks.map((block) => (
            <div key={block.blockIndex} className="space-y-4">
              <h3 className="text-lg font-mono uppercase tracking-wider text-secondary glow-text-secondary">
                Block {block.blockIndex}
              </h3>

              {/* Message Schedule */}
              <Card className="tech-panel">
                <CardHeader>
                  <CardTitle className="text-base font-mono uppercase tracking-wider">
                    Message Schedule W[0..63]
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-64 w-full">
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
                      {block.messageSchedule.map((w, i) => (
                        <HexChip key={i} label={`W[${i}]`} value={w} />
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Compression Rounds */}
              <Card className="tech-panel">
                <CardHeader>
                  <CardTitle className="text-base font-mono uppercase tracking-wider">
                    Compression Rounds (64 iterations)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-96 w-full">
                    <div className="space-y-2">
                      {block.rounds.map((round) => (
                        <div
                          key={round.round}
                          className="grid grid-cols-12 gap-2 items-center p-2 bg-black/20 rounded border border-border/30 hover:bg-black/30 transition-colors"
                        >
                          <div className="col-span-1 text-xs text-muted-foreground font-mono">
                            R{round.round}
                          </div>
                          <div className={`col-span-1 ${getVarColor("a")}`}>
                            <p className="text-[10px] font-mono truncate" title={round.a}>
                              {round.a.slice(0, 6)}
                            </p>
                          </div>
                          <div className={`col-span-1 ${getVarColor("b")}`}>
                            <p className="text-[10px] font-mono truncate" title={round.b}>
                              {round.b.slice(0, 6)}
                            </p>
                          </div>
                          <div className={`col-span-1 ${getVarColor("c")}`}>
                            <p className="text-[10px] font-mono truncate" title={round.c}>
                              {round.c.slice(0, 6)}
                            </p>
                          </div>
                          <div className={`col-span-1 ${getVarColor("d")}`}>
                            <p className="text-[10px] font-mono truncate" title={round.d}>
                              {round.d.slice(0, 6)}
                            </p>
                          </div>
                          <div className={`col-span-1 ${getVarColor("e")}`}>
                            <p className="text-[10px] font-mono truncate" title={round.e}>
                              {round.e.slice(0, 6)}
                            </p>
                          </div>
                          <div className={`col-span-1 ${getVarColor("f")}`}>
                            <p className="text-[10px] font-mono truncate" title={round.f}>
                              {round.f.slice(0, 6)}
                            </p>
                          </div>
                          <div className={`col-span-1 ${getVarColor("g")}`}>
                            <p className="text-[10px] font-mono truncate" title={round.g}>
                              {round.g.slice(0, 6)}
                            </p>
                          </div>
                          <div className={`col-span-1 ${getVarColor("h")}`}>
                            <p className="text-[10px] font-mono truncate" title={round.h}>
                              {round.h.slice(0, 6)}
                            </p>
                          </div>
                          <div className="col-span-1 text-[10px] text-muted-foreground font-mono truncate" title={round.t1}>
                            T1:{round.t1.slice(0, 4)}
                          </div>
                          <div className="col-span-1 text-[10px] text-muted-foreground font-mono truncate" title={round.t2}>
                            T2:{round.t2.slice(0, 4)}
                          </div>
                          <div className="col-span-1 text-[10px] text-cyan-400 font-mono truncate" title={round.w}>
                            W:{round.w.slice(0, 4)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          ))}

          {/* Final Digest */}
          <Card className="tech-panel border-primary/50">
            <CardHeader>
              <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary">
                Final SHA-256 Digest
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-black/40 rounded border border-primary/30 glow-box-primary">
                <p className="font-mono text-xl text-primary break-all glow-text-primary" data-testid="text-final-digest">
                  {analysis.digest}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
