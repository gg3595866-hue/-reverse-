import { useState } from "react";
import { useListEntries, useStoreEntry, useBulkStore, getListEntriesQueryKey, getGetHashStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Plus, Upload, Database } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

export function RecoveryTable() {
  const [singleWord, setSingleWord] = useState("");
  const [bulkWords, setBulkWords] = useState("");
  const [bulkResult, setBulkResult] = useState<{ added: number; skipped: number; total: number } | null>(null);

  const { data: entries, isLoading } = useListEntries();
  const storeEntry = useStoreEntry();
  const bulkStore = useBulkStore();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleStoreWord = () => {
    if (!singleWord.trim()) {
      toast({
        title: "Input required",
        description: "Please enter a word to store",
        variant: "destructive",
      });
      return;
    }

    storeEntry.mutate(
      { data: { plaintext: singleWord.trim() } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListEntriesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHashStatsQueryKey() });
          setSingleWord("");
          toast({
            title: "Stored successfully",
            description: `Added "${singleWord.trim()}" to recovery table`,
          });
        },
        onError: (error: any) => {
          toast({
            title: "Storage failed",
            description: error?.message || "Failed to store entry",
            variant: "destructive",
          });
        },
      }
    );
  };

  const handleBulkImport = () => {
    const words = bulkWords
      .split("\n")
      .map((w) => w.trim())
      .filter((w) => w.length > 0);

    if (words.length === 0) {
      toast({
        title: "No words found",
        description: "Please enter at least one word per line",
        variant: "destructive",
      });
      return;
    }

    bulkStore.mutate(
      { data: { words } },
      {
        onSuccess: (data) => {
          queryClient.invalidateQueries({ queryKey: getListEntriesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHashStatsQueryKey() });
          setBulkResult(data);
          setBulkWords("");
          toast({
            title: "Bulk import complete",
            description: `Added ${data.added} entries, skipped ${data.skipped} duplicates`,
          });
        },
        onError: (error: any) => {
          toast({
            title: "Bulk import failed",
            description: error?.message || "Failed to import words",
            variant: "destructive",
          });
        },
      }
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Store Words */}
      <div className="space-y-6">
        <Card className="tech-panel">
          <CardHeader>
            <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary">
              Store Single Entry
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="single-word" className="text-muted-foreground">
                Enter word or phrase
              </Label>
              <Input
                id="single-word"
                data-testid="input-single-word"
                value={singleWord}
                onChange={(e) => setSingleWord(e.target.value)}
                placeholder="e.g., password123"
                className="font-mono bg-black/30 border-border/50"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleStoreWord();
                }}
              />
            </div>
            <Button
              onClick={handleStoreWord}
              disabled={storeEntry.isPending}
              className="w-full"
              data-testid="button-store-single"
            >
              {storeEntry.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Storing...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Store
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card className="tech-panel">
          <CardHeader>
            <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary">
              Bulk Import
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bulk-words" className="text-muted-foreground">
                Enter one word per line
              </Label>
              <Textarea
                id="bulk-words"
                data-testid="textarea-bulk-words"
                value={bulkWords}
                onChange={(e) => setBulkWords(e.target.value)}
                placeholder="password&#10;admin&#10;123456&#10;..."
                className="min-h-[200px] font-mono bg-black/30 border-border/50"
              />
            </div>
            <Button
              onClick={handleBulkImport}
              disabled={bulkStore.isPending}
              className="w-full"
              data-testid="button-bulk-import"
            >
              {bulkStore.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Bulk Import
                </>
              )}
            </Button>
            {bulkResult && (
              <div className="p-3 bg-primary/10 border border-primary/30 rounded">
                <p className="text-sm font-mono text-primary" data-testid="text-bulk-result">
                  Added: {bulkResult.added} / Skipped: {bulkResult.skipped} /{" "}
                  Total: {bulkResult.total}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right: Table */}
      <Card className="tech-panel">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary flex items-center gap-2">
              <Database className="w-5 h-5" />
              Stored Entries
            </CardTitle>
            <Badge variant="outline" className="font-mono" data-testid="badge-entry-count">
              {entries?.length || 0}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : entries && entries.length > 0 ? (
            <ScrollArea className="h-[60vh] w-full">
              <div className="space-y-2">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    data-testid={`entry-${entry.id}`}
                    className="p-3 bg-black/20 rounded border border-border/30 hover:bg-black/30 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-sm text-foreground break-all">
                          {entry.plaintext}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground mt-1 truncate">
                          {entry.digest.slice(0, 16)}...
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDistanceToNow(new Date(entry.createdAt), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="py-12 text-center">
              <Database className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">
                No entries stored yet
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
