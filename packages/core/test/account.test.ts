import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSignUp } from "../src/index.ts";

const good = { company: " Acme ", email: " Ann@Acme.example ", password: " eight ch " };
test("sign-up details are cleaned, but the password is left alone", () => {
  assert.deepEqual(parseSignUp(good), { company: "Acme", email: "ann@acme.example", password: " eight ch " });
});
test("bad sign-up details get a clear message", () => {
  assert.throws(() => parseSignUp({ ...good, company: "  " }), /company name/);
  assert.throws(() => parseSignUp({ ...good, company: "x".repeat(121) }), /company name/);
  for (const email of ["", "ann", "ann@acme", "a b@acme.example"]) assert.throws(() => parseSignUp({ ...good, email }), /valid email/);
  for (const password of ["short", "x".repeat(73), null]) assert.throws(() => parseSignUp({ ...good, password }), /8 to 72/);
});
