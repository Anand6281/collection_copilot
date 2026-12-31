"use client";
import { useFormStatus } from "react-dom";

export function SubmitButton({ children, busy, quiet }: { children: string; busy: string; quiet?: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={quiet ? "quiet" : undefined}>{pending ? busy : children}</button>;
}
