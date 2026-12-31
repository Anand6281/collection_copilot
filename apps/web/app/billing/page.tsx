import { SubmitButton } from "@/components/submit-button.tsx";
import { openBilling } from "@/lib/workspace-actions.ts";
import { subscriptionStatus } from "@/lib/workspace.ts";

export const dynamic = "force-dynamic";
const TEXT: Record<string, string> = { demo: "Billing is off in the demo.", none: "You have no plan yet. A plan unlocks lead research.", active: "Your plan is active.", trialing: "Your trial is active.",
  past_due: "Your last payment failed. Update your card to keep your plan.", canceled: "Your plan has ended. Subscribe to use lead research again." };

export default async function Billing() {
  const { status } = await subscriptionStatus();
  return <main><h1>Billing</h1><section className="panel"><p>{TEXT[status] ?? "Your plan needs attention. Open billing to fix it."}</p>
    {status !== "demo" && <form action={openBilling} className="row"><SubmitButton busy="Opening Stripe…">{["none", "canceled"].includes(status) ? "Subscribe" : "Manage billing"}</SubmitButton></form>}</section>
  </main>;
}
