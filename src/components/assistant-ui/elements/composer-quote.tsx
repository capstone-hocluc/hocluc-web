import { ComposerPrimitive, useAuiState } from "@assistant-ui/react";
import { XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { QuoteBlock } from "./quote-block";

/** The quote the next message carries, above its words, with ✕ to drop it. */
export function ComposerQuote({ className }: { className?: string }) {
  const text = useAuiState((s) => s.composer.quote?.text);
  if (!text) return null;
  return (
    <ComposerPrimitive.Quote className={cn("flex items-start gap-2 px-2.5 pt-1", className)}>
      <QuoteBlock text={text} className="min-w-0 flex-1" />
      <ComposerPrimitive.QuoteDismiss
        aria-label="Bỏ đoạn đã chọn khỏi tin nhắn"
        title="Bỏ đoạn đã chọn"
        className="text-muted-foreground hover:text-foreground hover:bg-foreground/5 grid size-6 shrink-0 place-items-center rounded-md transition-colors"
      >
        <XIcon className="size-3.5" aria-hidden />
      </ComposerPrimitive.QuoteDismiss>
    </ComposerPrimitive.Quote>
  );
}
