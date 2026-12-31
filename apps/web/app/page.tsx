import { Dashboard } from "@/components/dashboard.tsx";
import { approve, dismiss, draftInvoice } from "@/lib/actions.ts";
import { isDemo } from "@/lib/env.ts";
import { markPaid } from "@/lib/invoice-actions.ts";
import { currentReminders, currentStore } from "@/lib/store.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function Page() {
  const store = await currentStore();
  const [invoices, drafts, reminders] = await Promise.all([store.invoices(), store.drafts(), currentReminders()]);
  const found = await Promise.all([...new Set(invoices.map((i) => i.customerId))].map((id) => store.customer(id)));
  const customers = Object.fromEntries(found.flatMap((c) => (c ? [[c.id, c]] : [])));
  return <Dashboard {...{ invoices, drafts, customers, reminders }} now={new Date()} demo={isDemo()} onDraft={draftInvoice} onApprove={approve} onDismiss={dismiss} onPaid={markPaid} />;
}
