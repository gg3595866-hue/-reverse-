import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[100dvh] bg-background flex items-center justify-center p-6">
      <div className="text-center space-y-6 max-w-md">
        <AlertTriangle className="w-16 h-16 mx-auto text-destructive" />
        <div className="space-y-2">
          <h1 className="text-4xl font-mono font-bold text-primary glow-text-primary">
            404
          </h1>
          <h2 className="text-xl font-semibold text-foreground">
            Page Not Found
          </h2>
          <p className="text-sm text-muted-foreground">
            The cryptographic trace you're looking for doesn't exist in this
            dimension.
          </p>
        </div>
        <Link href="/">
          <Button className="gap-2" data-testid="button-home">
            <Home className="w-4 h-4" />
            Return to Lab
          </Button>
        </Link>
      </div>
    </div>
  );
}
