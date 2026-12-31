export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
export function isDemo(): boolean {
  if (process.env.DEMO_MODE !== "1") return false;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error("Turn off DEMO_MODE before connecting a real database");
  return true;
}
