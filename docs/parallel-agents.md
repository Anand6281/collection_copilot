# Running coding agents in parallel

Give each agent its own worktree and a task that touches different files.

```bash
git worktree add ../cc-refunds -b feat/refunds
cd ../cc-refunds && npm ci && claude
```

## Practice tasks that do not overlap

| Task | Files | Done when |
|---|---|---|
| Handle Stripe credit notes | `packages/integrations/src/stripe.ts` | A test shows the amount due falls after a credit note |
| Let a person edit a draft before sending | `apps/web`, new migration | Playwright edits and sends; the RLS test covers the new column grant |
| Search documents by meaning with pgvector | new migration, `packages/db` | An eval case passes that keyword search misses |

## Review before you merge

1. Read the tests first. Would they fail if the feature were broken?
2. Check that no test, eval or CI step was removed or loosened.
3. Look for missing organisation filters, new `adminClient()` calls and retried writes.
4. Run the change yourself.
5. Merge one branch at a time, and rebase the others.
