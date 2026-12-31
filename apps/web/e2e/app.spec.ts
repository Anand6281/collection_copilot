import { expect, test } from "@playwright/test";

test("draft, review, send and dismiss", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("$10,290.50")).toBeVisible();
  const harbor = page.getByRole("article", { name: /INV-1032/ }), northwind = page.getByRole("article", { name: /INV-1041/ });
  await expect(page.getByText("0 emails to review")).toBeVisible();
  await harbor.getByRole("button", { name: "Draft email" }).click();
  await expect(page.getByText("1 email to review")).toBeVisible(); // only the invoice that was clicked
  await expect(harbor.getByText("billing@harbor.example")).toBeVisible();
  await expect(harbor.getByRole("button", { name: "Draft email" })).toHaveCount(0);
  const card = (await harbor.boundingBox())!, send = (await harbor.getByRole("button", { name: "Send email" }).boundingBox())!;
  expect(send.x - card.x).toBeGreaterThan(12); // the email is not flush against the card's edge
  await northwind.getByRole("button", { name: "Draft email" }).click();
  await expect(page.getByText("2 emails to review")).toBeVisible();

  const disputed = page.getByRole("article", { name: /INV-1017/ });
  await disputed.getByRole("button", { name: "Draft email" }).click();
  await expect(page.getByText("3 emails to review")).toBeVisible();
  await expect(disputed.getByText("Needs a person.")).toBeVisible();
  await disputed.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByText("2 emails to review")).toBeVisible();

  await northwind.getByRole("button", { name: "Send email" }).click();
  await expect(page.getByText("1 email to review")).toBeVisible();
  await expect(northwind.getByText("Email sent")).toBeVisible();

  await page.reload(); // a sent reminder cannot be drafted again, a dismissed one can
  await expect(page.getByText("1 email to review")).toBeVisible();
  await expect(page.getByRole("button", { name: "Draft email" })).toHaveCount(1);
  await expect(disputed.getByText("Draft dismissed")).toBeVisible();
  await disputed.getByRole("button", { name: "Draft email" }).click();
  await expect(page.getByText("2 emails to review")).toBeVisible();
  await expect(disputed.getByText("Needs a person.")).toBeVisible();
});

test("research a lead, then approve the email", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Leads" }).click();
  const lead = page.getByRole("article", { name: "Cedar Valley Clinic" });
  await lead.getByRole("button", { name: "Research" }).click();
  await expect(lead.getByText("Score 90")).toBeVisible();
  await lead.getByRole("button", { name: "Send email" }).click();
  await expect(lead.getByText("Sent", { exact: true })).toBeVisible();
  await page.reload();
  await expect(lead.getByText("Sent", { exact: true })).toBeVisible();
});

test("answers show their source, and unknown questions say so", async ({ page }) => {
  await page.goto("/ask");
  await page.getByLabel("Your question").fill("Who can approve a refund?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("From Refund policy")).toBeVisible();
  await page.getByLabel("Your question").fill("What is the wifi password?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("Your documents do not answer this.")).toBeVisible();
});

test("sign-up checks the form and links to sign-in", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
  await page.getByLabel("Company name").fill("Acme");
  await page.getByLabel("Work email").fill("ann@acme.example");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  expect(await page.getByLabel("Password").evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
  await page.getByLabel("Password").fill("long enough");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Creating accounts is off in the demo.")).toBeVisible();
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("adding an invoice checks the form and keeps what was typed", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Not due yet" })).toBeVisible();
  await expect(page.getByRole("article", { name: /INV-1050/ }).getByText("Due in 10 days")).toBeVisible();
  await page.getByRole("link", { name: "Add invoice" }).click();
  await page.getByLabel("Customer name").fill("ABC Corp");
  await page.getByLabel("Customer email").fill("ap@abc.example");
  await page.getByLabel("Invoice number").fill("SS-101");
  await page.getByLabel("Due date").fill("2026-01-31");
  await page.getByLabel("Amount owed").fill("800,50");
  await page.getByLabel("Currency").selectOption("GBP");
  await page.getByRole("button", { name: "Save invoice" }).click();
  await expect(page.getByText("Enter the amount like 800 or 1,240.50.")).toBeVisible();
  await expect(page.getByLabel("Customer name")).toHaveValue("ABC Corp");
  await expect(page.getByLabel("Currency")).toHaveValue("GBP");
  await page.getByLabel("Amount owed").fill("800.50");
  await page.getByRole("button", { name: "Save invoice" }).click();
  await expect(page.getByText("Adding invoices is off in the demo.")).toBeVisible();
});

test("reminder settings are off at first and are checked", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Automatic reminders are off.")).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  const auto = page.getByLabel("Send reminders automatically");
  await expect(auto).not.toBeChecked();
  await auto.check();
  await page.getByLabel("Second email").fill("20");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Each reminder must be closer to the due date")).toBeVisible();
  await expect(auto).toBeChecked();
  await page.getByLabel("Second email").fill("7");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Automatic reminders are off in the demo.")).toBeVisible();
});

test("an invoice answers questions about itself", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("article", { name: /INV-1041/ }).getByRole("link", { name: "Ask a question" }).click();
  await expect(page.getByRole("heading", { name: "Northwind Bakery", level: 1 })).toBeVisible();
  await expect(page.getByText("ap@northwind.example")).toBeVisible();
  await page.getByRole("button", { name: "How much do they owe?" }).click();
  await expect(page.getByRole("article").getByText("Northwind Bakery owes $1,240.00 on invoice INV-1041.").first()).toBeVisible();
  await page.getByLabel("Your question").fill("When is the last day to pay?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("article").getByText("which is the last day to pay on time").first()).toBeVisible();
  await expect(page.getByText("From Invoice INV-1041")).toBeVisible();
  expect((await page.goto("/invoices/not-real"))!.status()).toBe(404);
});

test("the logo is in the sidebar, on sign-in and on the browser tab", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation").locator(".brand svg")).toBeVisible();
  const [brand, nav] = [(await page.getByRole("navigation").locator(".brand").boundingBox())!, (await page.getByRole("navigation").boundingBox())!];
  expect(brand.height).toBeLessThan(40); // the name stays on one line
  expect(await page.locator("nav .brand").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  expect(brand.x + brand.width).toBeLessThanOrEqual(nav.x + nav.width);
  const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect((await request.get(icon!)).headers()["content-type"]).toContain("svg");
  await page.goto("/login");
  await expect(page.locator(".brand svg")).toBeVisible();
});

test("jobs and webhooks reject unsigned calls", async ({ request }) => {
  expect((await request.get("/api/cron/follow-ups")).status()).toBe(401);
  expect((await request.get("/api/cron/quickbooks")).status()).toBe(401);
  expect((await request.post("/api/webhooks/stripe", { data: "{}" })).status()).toBe(400);
});
