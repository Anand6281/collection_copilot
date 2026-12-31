import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAmount, parseInvoice } from "../src/index.ts";

const good = { customer: " ABC  Corp ", email: "AP@abc.example", number: "SS-101", amount: "$1,240.50", currency: "USD", dueDate: "2026-02-28", payUrl: "" };
test("a typed invoice is cleaned and stored in cents", () => {
  assert.deepEqual(parseInvoice(good), { customer: "ABC Corp", email: "ap@abc.example", number: "SS-101", amountDue: 124_050, currency: "USD", dueDate: "2026-02-28", payUrl: null });
  assert.equal(parseInvoice({ ...good, payUrl: "https://pay.example/1" }).payUrl, "https://pay.example/1");
});
test("amounts are exact, and unclear ones are refused", () => {
  assert.deepEqual(["800", "0.29", "19.9", "1,234,567.89"].map((a) => parseAmount(a, "USD")), [80_000, 29, 1_990, 123_456_789]);
  for (const bad of ["", "0", "0.00", "-5", "800,50", "1.234,56", "12,34", "1.005", "1e3", "abc"]) assert.throws(() => parseAmount(bad, "USD"), /Enter the amount/, bad);
});
test("bad invoice details get a clear message", () => {
  const bad = (over: object, message: RegExp) => assert.throws(() => parseInvoice({ ...good, ...over }), message);
  bad({ customer: "" }, /customer name/); bad({ email: "abc" }, /email/); bad({ number: "x".repeat(51) }, /invoice number/); bad({ currency: "XYZ" }, /currency/);
  bad({ dueDate: "2026-02-30" }, /due date/); bad({ dueDate: "" }, /due date/); bad({ payUrl: "http://pay.example" }, /https/); bad({ payUrl: "javascript:alert(1)" }, /https/);
});
