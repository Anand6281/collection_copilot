import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env, isDemo } from "./lib/env.ts";

/** Refreshes the session cookie. Pages do the actual access check in currentStore(). */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (isDemo()) return response;
  // Supabase sends the confirmation link to the site's home page. Pass it to the route that finishes signing in.
  if (request.nextUrl.pathname === "/" && request.nextUrl.searchParams.has("code")) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/confirm";
    return NextResponse.redirect(url);
  }
  const db = createServerClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), { cookies: {
    getAll: () => request.cookies.getAll(),
    setAll: (list, headers) => {
      for (const c of list) request.cookies.set(c.name, c.value);
      response = NextResponse.next({ request });
      for (const c of list) response.cookies.set(c.name, c.value, c.options);
      for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
    },
  } });
  await db.auth.getClaims();
  return response;
}
export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"] };
