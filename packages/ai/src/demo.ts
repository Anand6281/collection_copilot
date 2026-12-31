import type { ClaudeClient } from "./agent.ts";

/** Scripted stand-in for Claude: free, offline and predictable. Used by demo mode and tests. */
export const demoClaude: ClaudeClient = { messages: { async create({ messages }: { messages: { content: any }[] }) {
  const usage = { input_tokens: 0, output_tokens: 0 };
  const brief = JSON.parse(messages[0]!.content);
  if (messages.length === 1) return { stop_reason: "tool_use", usage, content: [
    { type: "tool_use", id: "t1", name: "get_customer", input: {} },
    { type: "tool_use", id: "t2", name: "search_policies", input: { query: `${brief.stage} reminders disputes` } },
  ] };
  const customer = JSON.parse(messages[2]!.content[0].content);
  const disputed = /disput/i.test(customer.notes);
  const line = { friendly: "It may have slipped through, so here is a quick reminder.", firm: "Could you tell us when we can expect payment?",
    final: "Please pay, or reply so we can sort out any problem together." }[brief.stage as string];
  const state = brief.stage === "upcoming" ? `is due on ${brief.dueDate}. This is a quick heads-up.` : `is ${brief.daysOverdue} days past due. ${line}`;
  const body = [`Hi ${customer.name} team,`,
    `Invoice ${brief.invoiceNumber} for ${brief.amountDue} ${state}`,
    brief.paymentLink ? `You can pay here: ${brief.paymentLink}` : "", "Thank you,\nAccounts team"].filter(Boolean).join("\n\n");
  return { stop_reason: "end_turn", usage, content: [{ type: "text", text: JSON.stringify({
    subject: `Invoice ${brief.invoiceNumber} is ${brief.stage === "upcoming" ? "due soon" : "past due"}`, body, needsHuman: disputed,
    reason: disputed ? "The customer disputes this invoice." : "" }) }] };
} } };
