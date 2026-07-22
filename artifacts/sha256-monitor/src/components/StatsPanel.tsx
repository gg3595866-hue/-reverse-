import { useGetHashStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Database, TrendingUp, TrendingDown, BarChart3 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export function StatsPanel() {
  const { data: stats, isLoading } = useGetHashStats();

  if (isLoading) {
    return (
      <Card className="tech-panel">
        <CardContent className="py-12 flex items-center justify-center">
          <div className="text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
            <p className="text-sm text-muted-foreground font-mono">
              Loading statistics...
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!stats) {
    return (
      <Card className="tech-panel">
        <CardContent className="py-12 text-center">
          <p className="text-sm text-muted-foreground">No statistics available</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="tech-panel border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Database className="w-4 h-4" />
              Total Entries
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-mono text-primary glow-text-primary" data-testid="stat-total-entries">
              {stats.totalEntries.toLocaleString()}
            </p>
          </CardContent>
        </Card>

        <Card className="tech-panel border-green-500/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <TrendingDown className="w-4 h-4" />
              Shortest Word
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-mono text-green-400" data-testid="stat-shortest-word">
              {stats.shortestWord !== null ? `${stats.shortestWord} chars` : "N/A"}
            </p>
          </CardContent>
        </Card>

        <Card className="tech-panel border-orange-500/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Longest Word
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-mono text-orange-400" data-testid="stat-longest-word">
              {stats.longestWord !== null ? `${stats.longestWord} chars` : "N/A"}
            </p>
          </CardContent>
        </Card>

        <Card className="tech-panel border-cyan-500/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              Average Length
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-mono text-cyan-400" data-testid="stat-average-length">
              {stats.averageLength !== null ? `${stats.averageLength.toFixed(1)} chars` : "N/A"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Entries */}
      <Card className="tech-panel">
        <CardHeader>
          <CardTitle className="text-lg font-mono uppercase tracking-wider text-primary">
            Recent Entries
          </CardTitle>
        </CardHeader>
        <CardContent>
          {stats.recentEntries.length > 0 ? (
            <ScrollArea className="h-[400px] w-full">
              <div className="space-y-3">
                {stats.recentEntries.map((entry, index) => (
                  <div
                    key={entry.id}
                    data-testid={`recent-entry-${index}`}
                    className="p-4 bg-black/20 rounded border border-border/30 hover:bg-black/30 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-base text-foreground break-all">
                          {entry.plaintext}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDistanceToNow(new Date(entry.createdAt), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">
                        Digest
                      </p>
                      <p className="font-mono text-xs text-primary/70 break-all">
                        {entry.digest}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="py-12 text-center">
              <Database className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">No entries yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
