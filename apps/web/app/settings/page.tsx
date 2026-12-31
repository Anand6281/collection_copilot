import { ActionForm } from "@/components/action-form.tsx";
import { saveReminders } from "@/lib/settings-actions.ts";
import { currentReminders } from "@/lib/store.ts";

export const dynamic = "force-dynamic";

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const [{ saved }, r] = await Promise.all([searchParams, currentReminders()]);
  const day = (label: string, name: string, value: number) => <label>{label}<input name={name} type="number" required min={1} max={60} defaultValue={value} /></label>;
  return <main>
    <h1>Settings</h1><p className="lede">Choose when customers hear from you about an invoice.</p>
    {saved && <p className="note" role="status">Saved. Automatic reminders are {r.auto ? "on" : "off"}.</p>}
    <section className="panel"><h2>Automatic reminders</h2>
      <ActionForm key={JSON.stringify(r)} action={saveReminders} label="Save settings" busy="Saving…">
        <label className="check"><input name="auto" type="checkbox" defaultChecked={r.auto} />Send reminders automatically</label>
        <p className="muted">When this is on, emails go to your customers without you checking each one. Invoices that are already late are included. Anything marked “Needs a person” still waits for you.</p>
        <h3>Days before the due date</h3>
        <div className="pair">{day("First email", "first", r.before[0])}{day("Second email", "second", r.before[1])}{day("Third email", "third", r.before[2])}</div>
        <h3>Days after the due date</h3>
        <div className="pair">{day("Final reminder", "after", r.after)}</div>
        <p className="muted">Emails go out once a day and stop when the invoice is paid. An invoice added close to its due date gets fewer emails.</p>
      </ActionForm></section>
  </main>;
}
