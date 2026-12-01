# All-plan activation access

All 20 supported games and activations are included in every catalog plan, including the four free programs and legacy prepaid accounts. Game types and monthly creation no longer depend on the plan. Existing simultaneous activation capacity and reward ticket accounting remain; all free programs have two active slots. Other paid modules, tenant ownership, roles and subscription lifecycle checks remain enforced.

The portal removes game upgrade badges, gives free programs a game shortcut, and permits publishing activities alongside their original benefit in Qori Customer. The additive migration replaces only the free activation capacity function, keeping its business row lock, two-slot quota, invoker context and empty search path. Identical SQL is included in both migration directories.

Validation on isolated PostgreSQL `qori_customer_qa`:

- 30 passing tests in `allPlanActivations.integration.test.js` and `planEntitlements.integration.test.js`: create, activate, load publicly, start and pause all 20 games on each of 14 plans; publication and concurrent quotas for every free program; unchanged ticket balance before awards; tenant isolation; suspension after cached catalog access; paid signup with simulated one-time payment and module authorization matrix.
- 51 passing tests across all-plan selector DOM, free program UI/integration, retained catalog, subscription enforcement, commercial limits/authorization and published activation toolbar contracts. Existing free-program tests verify reward debits and retries.
- Supabase CLI security advisors reported no error-level findings before and after migration in local QA. `git diff --check` passed.
- An additional historical responsive source test fails because it expects an old stylesheet query string (`responsive-containment-v436`) that was already replaced in production (`reveal-cards-hidden-v438`). No public-game CSS changed in this release.
- Visual mobile QA is not completed: browser inventory returned `The browser access host is unavailable`. DOM checks are not visual verification.

No real payment was initiated. Production release must be checked against its exact commit, health, public plan entitlements, referenced assets, and applied migration.
