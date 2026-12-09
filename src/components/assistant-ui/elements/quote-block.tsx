import MathText from "@/components/ui/MathText";
import { cn } from "@/lib/utils";

/** Words quoted into a message (a piece of the exam sheet), set as the sheet prints them, formulas included. */
export function QuoteBlock({ text, className }: { text: string; className?: string }) {
  return (
    <span
      className={cn(
        "border-primary/50 text-muted-foreground line-clamp-3 block border-s-2 ps-2 text-sm whitespace-pre-line",
        className,
      )}
    >
      <MathText>{text}</MathText>
    </span>
  );
}
