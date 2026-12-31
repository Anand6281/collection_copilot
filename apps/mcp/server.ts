/** MCP server: lets Claude Desktop or Claude Code search the company documents. Read-only, runs on your own computer. */
import { serviceDocs } from "@app/db";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

const find = serviceDocs();
function build() {
  const server = new McpServer({ name: "company-documents", version: "1.0.0" });
  server.registerTool("search_documents", {
    description: "Search the company's operating procedures.", inputSchema: z.object({ query: z.string().min(2).max(500) }),
    annotations: { readOnlyHint: true },
  }, async ({ query }) => {
    const docs = await find(query);
    return { content: [{ type: "text", text: docs.map((d) => `# ${d.title}\n${d.body}`).join("\n\n") || "No matching documents." }] };
  });
  return server;
}
serveStdio(build, { onerror: (error) => console.error(error) }); // stdout belongs to the protocol, so log to stderr
