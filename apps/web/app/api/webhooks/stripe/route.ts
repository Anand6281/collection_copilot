import { fromStripe, type StripeInvoice } from "@app/integrations";
import * as Sentry from "@sentry/nextjs";
import Stripe from "stripe";
import { env } from "@/lib/env.ts";
import { adminClient } from "@/lib/supabase.ts";

export async function POST(request: Request) {
  const payload = await request.text(); // the signature covers the raw body
  const stripe = new Stripe(env("STRIPE_SECRET_KEY")), secret = env("STRIPE_WEBHOOK_SECRET");
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return Response.json({ error: "invalid signature" }, { status: 400 });
  }
  if (event.type.startsWith("customer.subscription.")) {
    try {
      // Events can arrive late or out of order, so read the current state instead of trusting the event.
      const sub = await stripe.subscriptions.retrieve((event.data.object as Stripe.Subscription).id);
      if (sub.metadata.org_id) await adminClient().from("subscriptions").upsert({ org_id: sub.metadata.org_id, status: sub.status,
        stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id, updated_at: new Date().toISOString() }).throwOnError();
    } catch (error) {
      Sentry.captureException(error, { tags: { service: "stripe" } });
      return Response.json({ error: "update failed" }, { status: 500 });
    }
  }
  // Our own subscription invoices carry an org_id. They are not customer invoices to chase.
  const ours = event.type.startsWith("invoice.") && (event.data.object as Stripe.Invoice).parent?.subscription_details?.metadata?.org_id;
  if (event.type.startsWith("invoice.") && !ours) {
    const invoice = fromStripe(event.data.object as unknown as StripeInvoice, event.created);
    try {
      if (invoice) await adminClient().rpc("import_invoice", { p_org: env("STRIPE_ORG_ID"), p: invoice }).throwOnError();
    } catch (error) {
      Sentry.captureException(error, { tags: { service: "stripe" } });
      return Response.json({ error: "import failed" }, { status: 500 }); // Stripe will retry
    }
  }
  return Response.json({ received: true });
}
