import { useGetHashStats } from "@workspace/api-client-react";
import { Loader2, Activity, Database, Hash, BarChart3, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";

export function Stats() {
  const { data: stats, isLoading } = useGetHashStats();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="tech-panel border-primary/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">Total Vectors</div>
              <Database className="h-4 w-4 text-primary" />
            </div>
            <div className="text-3xl font-mono text-white glow-text-primary mt-2">
              {stats.totalEntries.toLocaleString()}
            </div>
          </CardContent>
        </Card>
        
        <Card className="tech-panel border-white/10">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">Avg Length</div>
              <BarChart3 className="h-4 w-4 text-secondary" />
            </div>
            <div className="text-3xl font-mono text-white mt-2">
              {stats.averageLength !== null ? stats.averageLength.toFixed(1) : "-"}
              <span className="text-sm text-muted-foreground ml-2">chars</span>
            </div>
          </CardContent>
        </Card>

        <Card className="tech-panel border-white/10">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">Shortest</div>
              <Hash className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="text-3xl font-mono text-white mt-2">
              {stats.shortestWord !== null ? stats.shortestWord : "-"}
              <span className="text-sm text-muted-foreground ml-2">chars</span>
            </div>
          </CardContent>
        </Card>

        <Card className="tech-panel border-white/10">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">Longest</div>
              <Hash className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="text-3xl font-mono text-white mt-2">
              {stats.longestWord !== null ? stats.longestWord : "-"}
              <span className="text-sm text-muted-foreground ml-2">chars</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="tech-panel border-white/10">
        <CardHeader className="bg-white/5 border-b border-white/10">
          <CardTitle className="text-sm font-mono flex items-center gap-2 text-white uppercase tracking-widest">
            <Clock className="h-4 w-4 text-secondary" /> Recent Acquisitions
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {stats.recentEntries.length > 0 ? (
            <div className="divide-y divide-white/5">
              {stats.recentEntries.map(entry => (
                <div key={entry.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/5 transition-colors">
                  <div className="font-mono text-primary text-sm font-medium">
                    {entry.plaintext}
                  </div>
                  <div className="font-mono text-[10px] text-gray-500 break-all md:max-w-[50%]">
                    {entry.digest}
                  </div>
                  <div className="font-mono text-[10px] text-muted-foreground shrink-0">
                    {format(new Date(entry.createdAt), "MMM d, HH:mm:ss")}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center font-mono text-sm text-muted-foreground">
              No recent activity.
            </div>
          )}
        </CardContent>
      </Card>
      
      <div className="text-center mt-12 text-xs font-mono text-white/20">
        <Activity className="h-4 w-4 inline-block mr-2 animate-pulse" />
        CRYPTANALYSIS WORKBENCH SYS_V1.0.0
      </div>
    </div>
  );
}
