export interface Doc { id: string; title: string; body: string }

const COMMON = new Set("about after also been before could does from have into many much need should that their them then there they this what when where which will with would your".split(" "));
export const searchTerms = (query: string) =>
  [...new Set(query.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])].filter((w) => !COMMON.has(w) && !["the", "and", "for", "how", "can", "who", "are", "was", "you", "our", "why"].includes(w)).slice(0, 12);

export function searchDocs(docs: Doc[], query: string, limit = 4): Doc[] {
  const terms = searchTerms(query);
  return docs.map((doc) => ({ doc, hits: terms.filter((t) => `${doc.title} ${doc.body}`.toLowerCase().includes(t)).length }))
    .filter((x) => x.hits > 0).sort((a, b) => b.hits - a.hits).slice(0, limit).map((x) => x.doc);
}

/** Splits long text on paragraphs so search returns the relevant part, not a whole manual. */
export function splitDoc(title: string, text: string, max = 1500): { title: string; body: string }[] {
  const parts: string[] = [];
  for (const p of text.split(/\n\s*\n/).flatMap((x) => x.trim().match(new RegExp(`[\\s\\S]{1,${max}}`, "g")) ?? [])) {
    const last = parts.at(-1);
    if (last && last.length + p.length + 2 <= max) parts[parts.length - 1] = `${last}\n\n${p}`; else parts.push(p);
  }
  return parts.map((body, i) => ({ title: parts.length > 1 ? `${title} (part ${i + 1})` : title, body }));
}

export const demoDocs: Doc[] = [
  { id: "d1", title: "New client onboarding", body: "Create the client record on the day the contract is signed. Hold the kickoff call within five business days. The account manager owns onboarding until day 30." },
  { id: "d2", title: "Refund policy", body: "Refunds under $500 can be approved by an account manager. Larger refunds need written approval from the finance lead. Refunds are paid within 10 business days." },
  { id: "d3", title: "Outage response", body: "Post in the incidents channel within 15 minutes of an outage. Send clients an update every hour until it is fixed. Write a review within two business days." },
];
