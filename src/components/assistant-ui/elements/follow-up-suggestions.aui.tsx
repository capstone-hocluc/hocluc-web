"use client";

import { AuiIf, useAuiState, ThreadPrimitive } from "@assistant-ui/react";
import { type FC, type MouseEvent } from "react";

const chip =
  "border-foreground/10 hover:bg-foreground/[0.03] hover:border-foreground/25 rounded-md border px-2.5 py-1 max-w-full text-start text-sm whitespace-normal [overflow-wrap:anywhere] transition-colors ease-in motion-reduce:transition-none";

/** Puts the cursor in the thread's composer, for an answer of the teacher's own words. */
function typeOwnAnswer(event: MouseEvent<HTMLButtonElement>) {
  const root = event.currentTarget.closest(".aui-thread-root") ?? document;
  root.querySelector<HTMLTextAreaElement>(".aui-composer-input")?.focus();
}

const FollowupSuggestionsRow: FC = () => {
  const suggestions = useAuiState((s) => s.thread.suggestions);
  // The last reply asks the teacher a question: its suggestions are answers, and they may type another.
  const answers = useAuiState((s) => Boolean(s.thread.messages.at(-1)?.metadata?.custom?.answerChoices));
  return (
    <div className="aui-thread-followup-suggestions flex w-full min-w-0 flex-wrap gap-2 px-0.5">
      {suggestions.map((suggestion) => (
        <ThreadPrimitive.Suggestion
          key={suggestion.prompt}
          className={`aui-thread-followup-suggestion ${chip}`}
          prompt={suggestion.prompt}
          send
        >
          {suggestion.title ?? suggestion.prompt}
          {suggestion.label && (
            <span className="aui-thread-followup-suggestion-label text-muted-foreground ms-1">
              {suggestion.label}
            </span>
          )}
        </ThreadPrimitive.Suggestion>
      ))}
      {answers && (
        <button type="button" className={`aui-thread-followup-suggestion text-muted-foreground ${chip}`} onClick={typeOwnAnswer}>
          Khác…
        </button>
      )}
    </div>
  );
};

export const ThreadFollowupSuggestions: FC = () => (
  <AuiIf
    condition={(s) =>
      !s.thread.isEmpty &&
      !s.thread.isRunning &&
      s.thread.suggestions.length > 0
    }
  >
    <FollowupSuggestionsRow />
  </AuiIf>
);
