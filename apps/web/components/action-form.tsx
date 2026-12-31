"use client";
import { useActionState, useRef, type ReactNode } from "react";
import { SubmitButton } from "./submit-button.tsx";

/** A form whose action returns an error message, or null when it worked. */
export function ActionForm({ action, label, busy, children }: { action: (prev: string | null, form: FormData) => Promise<string | null>; label: string; busy: string; children: ReactNode }) {
  const failed = useRef(false);
  const [error, run] = useActionState(async (prev: string | null, form: FormData) => {
    const message = await action(prev, form);
    failed.current = message !== null;
    return message;
  }, null);
  // React clears a form after every submit. Keep what was typed when there is something to fix.
  return <form action={run} onReset={(e) => { if (failed.current) e.preventDefault(); }} className="stack">{children}
    {error && <p className="flag" role="alert">{error}</p>}<div><SubmitButton busy={busy}>{label}</SubmitButton></div></form>;
}
