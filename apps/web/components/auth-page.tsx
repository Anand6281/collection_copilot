import type { ReactNode } from "react";
import { Brand } from "./brand.tsx";

const POINTS = [["Invoices", "A polite reminder for each late invoice. Nothing is sent until you approve it."],
  ["Leads", "Company research with a score you can check and a first email."],
  ["Ask", "Answers from your own documents, with the source quoted."]] as const;

/** Shared frame for sign-in, sign-up and naming a company. */
export function AuthPage({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return <div className="auth">
    <aside><Brand />
      <div><p className="pitch">Get paid on time, without the awkward emails.</p>
        <dl>{POINTS.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl></div>
    </aside>
    <main><h1>{title}</h1><p className="muted">{lede}</p>{children}</main>
  </div>;
}
