"use client";
import { useActionState } from "react";
import { SubmitButton } from "./submit-button.tsx";

export type DraftAction = (prev: string | null, form: FormData) => Promise<string | null>;
/** Drafts the email for one invoice and shows a message if that fails. */
export function DraftButton({ id, action }: { id: string; action: DraftAction }) {
  const [error, run] = useActionState(action, null);
  return <form action={run} className="draft"><input type="hidden" name="id" value={id} />
    <SubmitButton busy="Writing…">Draft email</SubmitButton>{error && <p className="flag" role="alert">{error}</p>}</form>;
}
