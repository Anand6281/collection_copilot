import { INVOICE_CURRENCIES } from "@app/core";
import Link from "next/link";
import { ActionForm } from "@/components/action-form.tsx";
import { addInvoice } from "@/lib/invoice-actions.ts";
import { currentOrg } from "@/lib/store.ts";

export const dynamic = "force-dynamic";

export default async function NewInvoice() {
  await currentOrg(); // sends signed-out visitors to sign-in
  return <main>
    <h1>Add an invoice</h1><p className="lede">For an invoice you have already sent. We help you follow up if it is not paid on time.</p>
    <section className="panel"><ActionForm action={addInvoice} label="Save invoice" busy="Saving…">
      <div className="pair">
        <label>Customer name<input name="customer" required maxLength={120} placeholder="ABC Corp" /></label>
        <label>Customer email<input name="email" type="email" required maxLength={254} placeholder="accounts@abccorp.com" /></label>
        <label>Invoice number<input name="number" required maxLength={50} placeholder="INV-101" /></label>
        <label>Due date<input name="dueDate" type="date" required /></label>
        <label>Amount owed<input name="amount" required inputMode="decimal" placeholder="800.00" /></label>
        <label>Currency<select name="currency" defaultValue="USD">{INVOICE_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <label>Payment link (optional)<input name="payUrl" type="url" placeholder="https://" /></label>
    </ActionForm></section>
    <p className="switch"><Link href="/">Back to invoices</Link></p>
  </main>;
}
