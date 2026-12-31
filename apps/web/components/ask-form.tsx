"use client";
import { useActionState, useRef } from "react";
import type { AskState } from "@/lib/workspace-actions.ts";
import { SubmitButton } from "./submit-button.tsx";

export function AskForm({ action, placeholder = "Who can approve a refund?", examples = [] }: { action: (prev: AskState, form: FormData) => Promise<AskState>; placeholder?: string; examples?: string[] }) {
  const [state, run, busy] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null), input = useRef<HTMLInputElement>(null);
  const use = (question: string) => { input.current!.value = question; form.current!.requestSubmit(); };
  return <>
    <form action={run} ref={form} className="stack">
      <label>Your question<input name="question" ref={input} required maxLength={500} placeholder={placeholder} /></label>
      {examples.length > 0 && <div className="examples">{examples.map((q) => <button key={q} type="button" className="quiet" disabled={busy} onClick={() => use(q)}>{q}</button>)}</div>}
      <div><SubmitButton busy="Looking…">Ask</SubmitButton></div>
    </form>
    <div aria-live="polite">{state && <article>
      <p className="muted">{state.question}</p>
      {state.error && <p className="flag">{state.error}</p>}
      {state.answer && <p className="body">{state.answer.answer}</p>}
      {state.answer?.sources.map((s) => <blockquote key={s.title + s.quote}>{s.quote}<footer>From {s.title}</footer></blockquote>)}
    </article>}</div>
  </>;
}
