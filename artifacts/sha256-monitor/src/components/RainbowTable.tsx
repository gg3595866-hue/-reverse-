import { useStoreEntry, useBulkStore, useListEntries, getListEntriesQueryKey, getGetHashStatsQueryKey } from "@workspace/api-client-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Database, Plus, Upload, Loader2, LayoutList, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

export function RainbowTable() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [singleWord, setSingleWord] = useState("");
  const [bulkWords, setBulkWords] = useState("");

  const storeEntry = useStoreEntry();
  const bulkStore = useBulkStore();
  const { data: entries, isLoading: entriesLoading } = useListEntries();

  const handleStoreSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleWord.trim()) return;
    
    storeEntry.mutate({ data: { plaintext: singleWord.trim() } }, {
      onSuccess: () => {
        setSingleWord("");
        queryClient.invalidateQueries({ queryKey: getListEntriesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHashStatsQueryKey() });
        toast({
          title: "Entry Stored",
          description: "Successfully added to rainbow table.",
          className: "bg-black border-primary text-primary font-mono",
        });
      }
    });
  };

  const handleBulkStore = (e: React.FormEvent) => {
    e.preventDefault();
    const words = bulkWords.split('\n').map(w => w.trim()).filter(w => w.length > 0);
    if (words.length === 0) return;

    bulkStore.mutate({ data: { words } }, {
      onSuccess: (data) => {
        setBulkWords("");
        queryClient.invalidateQueries({ queryKey: getListEntriesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHashStatsQueryKey() });
        toast({
          title: "Bulk Import Complete",
          description: `Added ${data.added} entries. Skipped ${data.skipped} duplicates.`,
          className: "bg-black border-primary text-primary font-mono",
        });
      }
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Sidebar: Data Entry */}
      <div className="xl:col-span-1 space-y-6">
        <Tabs defaultValue="single" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-black/60 border border-white/10 p-1">
            <TabsTrigger value="single" className="font-mono text-xs data-[state=active]:bg-primary/20 data-[state=active]:text-primary">Single Entry</TabsTrigger>
            <TabsTrigger value="bulk" className="font-mono text-xs data-[state=active]:bg-primary/20 data-[state=active]:text-primary">Bulk Import</TabsTrigger>
          </TabsList>
          
          <TabsContent value="single" className="mt-4">
            <Card className="tech-panel border-white/10">
              <CardHeader className="pb-4">
                <CardTitle className="text-sm font-mono flex items-center gap-2 text-white">
                  <Plus className="h-4 w-4 text-primary" /> Store Pattern
                </CardTitle>
                <CardDescription className="text-xs font-mono">
                  Hash and store a single string for future dictionary attacks.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleStoreSingle} className="space-y-4">
                  <Input
                    placeholder="Enter plaintext..."
                    value={singleWord}
                    onChange={(e) => setSingleWord(e.target.value)}
                    className="font-mono bg-black/50 border-white/10"
                    data-testid="input-single-word"
                  />
                  <Button 
                    type="submit" 
                    disabled={storeEntry.isPending || !singleWord.trim()}
                    className="w-full font-mono bg-primary/20 text-primary hover:bg-primary/30 border border-primary/50"
                  >
                    {storeEntry.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Database className="h-4 w-4 mr-2" />}
                    Store Vector
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="bulk" className="mt-4">
            <Card className="tech-panel border-white/10">
              <CardHeader className="pb-4">
                <CardTitle className="text-sm font-mono flex items-center gap-2 text-white">
                  <Upload className="h-4 w-4 text-primary" /> Dictionary Injection
                </CardTitle>
                <CardDescription className="text-xs font-mono">
                  Upload a newline-separated wordlist. Duplicates are skipped automatically.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleBulkStore} className="space-y-4">
                  <Textarea
                    placeholder="password&#10;123456&#10;admin&#10;qwerty"
                    value={bulkWords}
                    onChange={(e) => setBulkWords(e.target.value)}
                    className="font-mono bg-black/50 border-white/10 min-h-[200px] text-xs leading-relaxed resize-none"
                    data-testid="textarea-bulk-words"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                    <span>{bulkWords.split('\n').filter(w => w.trim()).length} lines detected</span>
                  </div>
                  <Button 
                    type="submit" 
                    disabled={bulkStore.isPending || !bulkWords.trim()}
                    className="w-full font-mono bg-primary/20 text-primary hover:bg-primary/30 border border-primary/50"
                  >
                    {bulkStore.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Database className="h-4 w-4 mr-2" />}
                    Execute Bulk Hash
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Main Content: Table Viewer */}
      <div className="xl:col-span-2">
        <Card className="tech-panel border-white/10 h-full flex flex-col">
          <CardHeader className="pb-4 border-b border-white/5 bg-white/5">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-mono flex items-center gap-2 text-white uppercase tracking-widest">
                <LayoutList className="h-4 w-4 text-secondary" /> Dictionary Vectors
              </CardTitle>
              <Badge variant="outline" className="font-mono text-secondary border-secondary/30 bg-secondary/10">
                {entries?.length || 0} Records
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 min-h-[500px]">
            {entriesLoading ? (
              <div className="h-full flex items-center justify-center">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
              </div>
            ) : entries && entries.length > 0 ? (
              <ScrollArea className="h-[600px] w-full">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="bg-black/60 sticky top-0 z-10">
                    <tr>
                      <th className="px-4 py-3 text-muted-foreground font-medium border-b border-white/10 w-1/4">Plaintext</th>
                      <th className="px-4 py-3 text-muted-foreground font-medium border-b border-white/10 w-1/2">SHA-256 Digest</th>
                      <th className="px-4 py-3 text-muted-foreground font-medium border-b border-white/10 text-right">Acquired</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {entries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-white/5 transition-colors group">
                        <td className="px-4 py-3 text-white font-medium group-hover:text-primary transition-colors">
                          {entry.plaintext}
                        </td>
                        <td className="px-4 py-3 text-gray-500 font-mono text-[10px] break-all group-hover:text-gray-300 transition-colors">
                          {entry.digest}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground/50 text-right flex items-center justify-end gap-2 text-[10px]">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(entry.createdAt), "MMM d, HH:mm")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground font-mono space-y-2 p-8 text-center">
                <Database className="h-12 w-12 text-white/10 mb-2" />
                <p>No vectors in database.</p>
                <p className="text-xs">Store patterns or execute a bulk import to populate the dictionary.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
