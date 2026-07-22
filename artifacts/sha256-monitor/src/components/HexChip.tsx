import { cn } from "@/lib/utils";

interface HexChipProps {
  value: string;
  label?: string;
  className?: string;
  glow?: boolean;
}

export function HexChip({ value, label, className, glow = false }: HexChipProps) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {label && (
        <span className="text-xs text-muted-foreground font-mono uppercase tracking-wider">
          {label}
        </span>
      )}
      <div
        className={cn(
          "px-2 py-1 rounded bg-muted/30 border border-border/50 font-mono text-sm",
          "hover:bg-muted/50 transition-colors",
          glow && "glow-box-primary"
        )}
      >
        {value}
      </div>
    </div>
  );
}
