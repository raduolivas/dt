# Next steps plan (from 2026-12-01)

Status snapshot first, then the plan. Everything marked **owner** needs the owner's hands (console, phone, approval, or a decision). Everything else Claude can do in this repo.

## 1. Where we are

**Merged to `main`:** M0, M1, M2 (+ follow-ups), M3, M4 (PR #20), M5 (PR #23), the pixel-art tracking map (PR #52), OBS steps 1–3 (PR #42), Mission Control groundwork and app (PRs #29, #35–#40), the Go 1.27.4 bump (PR #41).

**Open:**
- **#58** `fix(web): cross-spawn 7.1.2`: fixes the critical `cross-spawn` advisory in both `web/` and `observability/mission-control/web/`. Its `smoke` check failed on the first run (see Phase 0).
- **#56** Go group bump: its `go` check was fixed by `go mod tidy` in the Mission Control module (commit `feeb127`). Its `web` check fails on the same audit #58 fixes.
- **#57** web group bump: touches `web/pnpm-lock.yaml`, so it will conflict with #58 until #58 lands.
- **#53, #54, #55**: CI green. Not merged (owner call).

**Blocked on the owner:**
- **AWS apply.** Paused for budget (D28). The owner has now paid for the paid plan, so this can resume. Runbook: `docs/runbooks/aws-account-setup.md`, step 2 (enable IAM Identity Center in eu-central-1), then phase A from CloudShell, then phase B.
- **M5 phone checkpoint** (Task 11): iPhone SE clarity, EN/NL copy, battery figure.
- **M4 staging gate:** tiles upload, device measurements, look and Dutch copy review on staging.

**Docs drift to fix:** `PROJECT_CONTEXT.md` still says M5 is "code complete, not pushed". It was merged as PR #23.

## 2. Plan

### Phase 0: unblock CI (this week, Claude)
1. Re-run the `smoke` check on #58. Its first failure was `tracking` logging `simulation_ingest_failed: courier not found` and an empty trail, plus a 502 from edge on `/readyz` before the stack was up. Both look like startup ordering, not the audit change. If it fails again, read the M5 smoke fix (`1eacd64`, "accept the early 404 before the courier reaches tracking") and check whether the simulator races the courier registration.
2. When #58 is green, rebase #57 and #56 onto `main` and confirm their checks.
3. **Owner:** approve the merges of the green PRs (#53, #54, #55, then #57 and #56 once green). Claude does not merge to `main` without that.

**Done when:** #53–#58 are merged or have a written reason to wait.

### Phase 1: AWS resume and M4 staging gate (owner-led, Claude supports)
1. **Owner:** runbook step 2 in the AWS console (Identity Center, MFA "every time", register at sign-in).
2. **Owner, CloudShell as root:** phase A (`make aws-bootstrap PHASE=a`). Claude can review the script output if pasted.
3. **Owner:** step 4 (sign in through Identity Center, phase B). Then root is never used again.
4. Claude: check the budget figures against OQ27 (USD vs EUR in AWS Budgets), since the bootstrap has a `budget_unit` variable.
5. **Owner:** `docs/runbooks/tiles.md` (tile upload, P10), then the M4 gate: device measurements and the look and Dutch copy review. Record results in `docs/m4-followups.md`.
6. **Owner:** M3 staging p95 and the M5 staging checks (courier-path latency, battery on iPhone SE).

**Done when:** staging is up, the M4 gate is recorded, and the staging p95 and M5 numbers are in the docs.

### Phase 2: close M5 (owner, Claude prepares)
1. **Owner:** M5 phone checkpoint (`docs/runbooks/courier-phone-test.md`, Task 11).
2. **Owner:** rule on OQ29 (grace window for the previous refresh token).
3. Claude: turn the outcome into `docs/m5-followups.md` rulings and fix anything the checkpoint finds.

### Phase 3: M6 webhooks (Claude, next engineering milestone)
Scope from `PROJECT_CONTEXT.md`: `courier.signal_lost`, `courier.signal_restored`, `eta_changed` events.
1. Write the M6 plan (`writing-plans` skill) against the existing webhooks service and the M3 `dt:active` reconcile item (follow-up 7 in the M3 list). That item decides whether `signal_lost` can fire at all after a Redis flush, so it goes first.
2. TDD the events, signing and retry paths; run `make ci` and `make smoke`.
3. Open the PR; owner reviews and merges.

**Owner decision needed:** does M6 start before the AWS staging gate? (Claude's lean: yes. M6 needs no AWS account.)

### Phase 4: M7 console and billing (Claude, owner decisions first)
- Stripe account and products (R16, D18, D25 prices) are an **owner** setup step before code.
- Scope: per-plan relay limits, raw-retention setting, branding, lapsed-subscription behaviour (OQ for `live_enabled = false`).
- Plan after Phase 3, since the console consumes webhook and tracking data.

### Phase 5: hardening and follow-ups (Claude, when touching the code)
- **Correctness first:** M3 follow-up 7 (reconcile `dt:active` from Postgres on startup) and follow-up 8 (OSRM deadline or circuit breaker, see `docs/m3-followups.md`).
- **Security:** M3 follow-up 12 (domain-separate link tokens and API keys), M2 deferred minor on `svc_<svc>` writing `schema_migrations`.
- **Observability:** OBS step 4 (CloudWatch EMF and X-Ray exporters) after the AWS resume, plus the OQ30 decision.
- **Supply chain:** `minimatch` moderate advisory (eslint, both web packages). Not in the CI gate, so it can go in a normal bump.
- **Mission Control:** `mc1` and `mc2` follow-ups; the store tests need Docker to run locally.

### Phase 6: M10 dispatch-lite (later)
After the MVP (M9) per D26. Only the End-to-end plan. Keep courier sessions and the courier link able to list offers later, as D26 requires.

## 3. Decisions the owner needs to make

1. Merge the green Dependabot PRs (Phase 0), or leave them?
2. Does M6 start before the AWS staging gate (Phase 3)?
3. OQ29: grace window for the previous refresh token (Phase 2).
4. OQ27: AWS Budgets in USD or EUR (Phase 1).
5. Stripe setup (Phase 4): who creates the account and products, and when.

## 4. Risks

- **AWS cost:** the paid plan starts billing. Budgets must be set before the apply (`budget_unit`, OQ27).
- **Smoke flakiness:** the smoke check fails on startup ordering. Fix the cause, don't re-run until green.
- **Dependabot merge order:** #57 and #56 both touch lockfiles. Merge one at a time and rebase the rest.
- **Local test gaps:** Docker is not running in this environment, so store tests needing Postgres run only in CI.

## 5. What Claude will do next, unless the owner says otherwise

1. Re-check #58 smoke and get #58, then #57 and #56, green.
2. Fix the `PROJECT_CONTEXT.md` M5 line.
3. Write the M6 plan.
