import { ActionForm } from "@/components/action-form.tsx";
import { AskForm } from "@/components/ask-form.tsx";
import { isDemo } from "@/lib/env.ts";
import { ask, saveDoc } from "@/lib/workspace-actions.ts";
import { docTitles } from "@/lib/workspace.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function Ask() {
  const titles = await docTitles();
  return <main>
    {isDemo() && <p className="demo">Demo mode: sample documents and scripted answers.</p>}
    <h1>Ask your documents</h1><p className="lede">Every answer quotes the document it came from.</p>
    <AskForm action={ask} />
    <section className="panel"><h2>Documents</h2>{titles.length ? <ul>{titles.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="muted">Add a document to start asking questions.</p>}</section>
    {!isDemo() && <section className="panel"><h2>Add a document</h2><ActionForm action={saveDoc} label="Add document" busy="Adding…">
      <label>Title<input name="title" required maxLength={150} /></label>
      <label>Text<textarea name="text" required rows={8} /></label>
    </ActionForm></section>}
  </main>;
}
