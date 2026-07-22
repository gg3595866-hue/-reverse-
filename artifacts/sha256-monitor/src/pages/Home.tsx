import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HashMonitor } from "@/components/HashMonitor";
import { ReverseEngine } from "@/components/ReverseEngine";
import { RecoveryTable } from "@/components/RecoveryTable";
import { StatsPanel } from "@/components/StatsPanel";
import { GuidedEngine } from "@/components/GuidedEngine";
import { Hash, ArrowLeftRight, Database, BarChart3, Brain } from "lucide-react";

export default function Home() {
  const [activeTab, setActiveTab] = useState("monitor");

  return (
    <div className="min-h-[100dvh] bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-black/40 backdrop-blur-md">
        <div className="container mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <Hash className="w-8 h-8 text-primary glow-text-primary" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight font-mono uppercase">
                SHA-256 Monitor & Recovery Lab
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Cryptanalysis instrument — every step visible
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5 max-w-4xl mx-auto mb-8">
            <TabsTrigger value="monitor" data-testid="tab-monitor">
              <Hash className="w-4 h-4 mr-2" />
              Hash Monitor
            </TabsTrigger>
            <TabsTrigger value="reverse" data-testid="tab-reverse">
              <ArrowLeftRight className="w-4 h-4 mr-2" />
              Reverse Engine
            </TabsTrigger>
            <TabsTrigger value="guided" data-testid="tab-guided">
              <Brain className="w-4 h-4 mr-2" />
              Guided Engine
            </TabsTrigger>
            <TabsTrigger value="table" data-testid="tab-table">
              <Database className="w-4 h-4 mr-2" />
              Recovery Table
            </TabsTrigger>
            <TabsTrigger value="stats" data-testid="tab-stats">
              <BarChart3 className="w-4 h-4 mr-2" />
              Stats
            </TabsTrigger>
          </TabsList>

          <TabsContent value="monitor" className="space-y-4">
            <HashMonitor />
          </TabsContent>

          <TabsContent value="reverse" className="space-y-4">
            <ReverseEngine />
          </TabsContent>

          <TabsContent value="guided" className="space-y-4">
            <GuidedEngine />
          </TabsContent>

          <TabsContent value="table" className="space-y-4">
            <RecoveryTable />
          </TabsContent>

          <TabsContent value="stats" className="space-y-4">
            <StatsPanel />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
