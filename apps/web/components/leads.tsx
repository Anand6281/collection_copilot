import { scoreLead, type Lead } from "@app/core";
import { SubmitButton } from "./submit-button.tsx";

type Action = (form: FormData) => Promise<void>;
const LABEL: Record<Lead["status"], string> = { new: "Not researched", researching: "Researching", research_failed: "Research failed", ready: "Ready to review", sending: "Check Sent Items", sent: "Sent", failed: "May not have sent. Check Sent Items", dismissed: "Dismissed" };

export function LeadList({ leads, onResearch, onApprove, onDismiss }: { leads: Lead[]; onResearch: Action; onApprove: Action; onDismiss: Action }) {
  if (!leads.length) return <p className="muted">No leads yet. Add a company to research it.</p>;
  return <>{leads.map((l) => <article key={l.id} aria-label={l.company}>
    <div className="top"><div><h2>{l.company}</h2><p className="muted">{l.domain}</p></div>{l.score !== null && <strong className="score">Score {l.score}</strong>}</div>
    <p><span className="chip">{LABEL[l.status]}</span></p>
    {l.research && <div className="facts">
      <p>{scoreLead(l.research).parts.map((p) => `${p.label} +${p.points}`).join(", ") || "No match with your ideal customer"}</p>
      {l.research.findings.length > 0 && <ul>{l.research.findings.map((f) => <li key={f.url + f.fact}>{f.fact} (<a href={f.url} target="_blank" rel="noopener noreferrer nofollow">source</a>)</li>)}</ul>}
    </div>}
    {l.status === "ready" && l.research && <div className="mail"><dl><div><dt>To</dt><dd>{l.email}</dd></div></dl><h3>{l.research.subject}</h3><p className="body">{l.research.body}</p>
      <div className="row">
        <form action={onApprove}><input type="hidden" name="id" value={l.id} /><SubmitButton busy="Sending…">Send email</SubmitButton></form>
        <form action={onDismiss}><input type="hidden" name="id" value={l.id} /><SubmitButton busy="Dismissing…" quiet>Dismiss</SubmitButton></form>
      </div></div>}
    {["new", "research_failed", "researching"].includes(l.status) && <form action={onResearch} className="row"><input type="hidden" name="id" value={l.id} /><SubmitButton busy="Researching…">{l.status === "new" ? "Research" : "Try again"}</SubmitButton></form>}
  </article>)}</>;
}
