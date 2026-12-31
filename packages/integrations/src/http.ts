export type Fetch = typeof fetch;
export class ApiError extends Error {
  status: number;
  constructor(service: string, status: number) { super(`${service} returned HTTP ${status}`); this.name = "ApiError"; this.status = status; }
}
export interface Options { service: string; fetch?: Fetch; sleep?: (ms: number) => Promise<unknown> }

/** Retries 429 always, and 5xx or network errors only for reads: repeating a failed write could send twice. */
export async function request(url: string, init: RequestInit & { safe?: boolean }, o: Options): Promise<Response> {
  const { safe = (init.method ?? "GET") === "GET", ...rest } = init;
  const sleep = o.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  for (let attempt = 0; ; attempt++) {
    let res: Response | undefined, error: unknown;
    try { res = await (o.fetch ?? fetch)(url, { ...rest, signal: AbortSignal.timeout(15_000) }); } catch (e) { error = e; }
    if (res?.ok) return res;
    const retry = attempt < 3 && (res?.status === 429 || (safe && (!res || res.status >= 500)));
    if (!retry) throw res ? new ApiError(o.service, res.status) : error;
    const after = Number(res?.headers.get("retry-after"));
    await sleep(after > 0 ? Math.min(after, 20) * 1000 : 2 ** attempt * 500);
  }
}
export const form = (data: Record<string, string>) => ({
  method: "POST", body: new URLSearchParams(data).toString(),
  headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" } as Record<string, string>,
});
export const json = (token: string, body: unknown) => ({
  method: "POST", body: JSON.stringify(body), headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
});
