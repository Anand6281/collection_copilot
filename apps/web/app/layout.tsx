import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Nav } from "@/components/nav.tsx";
import { signOut } from "@/lib/account-actions.ts";
import { isDemo } from "@/lib/env.ts";
import "./globals.css";

export const metadata: Metadata = { title: "Collections Copilot", description: "Invoice follow-ups, lead research and answers from company documents" };
export default function Layout({ children }: { children: ReactNode }) { return <html lang="en"><body><div className="shell"><Nav {...(isDemo() ? {} : { onSignOut: signOut })} />{children}</div></body></html>; }
