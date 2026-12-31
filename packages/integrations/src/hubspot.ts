import { json, request, type Options } from "./http.ts";

/** Adds a note to the matching contact. Returns false when HubSpot has no such contact. */
export async function logNote(token: string, email: string, note: string, h: Omit<Options, "service"> = {}): Promise<boolean> {
  const o = { ...h, service: "HubSpot" }, base = "https://api.hubapi.com/crm/v3/objects";
  const found = await request(`${base}/contacts/search`, { ...json(token, {
    filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: email }] }], limit: 1,
  }), safe: true }, o);
  const id = ((await found.json()) as { results: { id: string }[] }).results[0]?.id;
  if (!id) return false;
  const html = note.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");
  await request(`${base}/notes`, json(token, {
    properties: { hs_timestamp: new Date().toISOString(), hs_note_body: html },
    associations: [{ to: { id }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 202 }] }],
  }), o);
  return true;
}
