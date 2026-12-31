"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "./brand.tsx";
import { SubmitButton } from "./submit-button.tsx";

const LINKS = [["/", "Invoices"], ["/leads", "Leads"], ["/ask", "Ask"], ["/billing", "Billing"], ["/settings", "Settings"]] as const;
const NO_NAV = ["/login", "/signup", "/welcome"];
/** `onSignOut` is left out in the demo, where nobody is signed in. */
export function Nav({ onSignOut }: { onSignOut?: () => Promise<void> }) {
  const path = usePathname();
  if (NO_NAV.includes(path)) return null;
  return <nav aria-label="Main"><Brand />
    <div className="links">{LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href || (href === "/" && path.startsWith("/invoices")) ? "page" : undefined}>{label}</Link>)}</div>
    {onSignOut && <form action={onSignOut}><SubmitButton busy="Signing out…" quiet>Sign out</SubmitButton></form>}
  </nav>;
}
