# HR Super Agent

## Purpose

HR Super Agent is the local orchestration layer for the existing HR Portal assistant. It turns compound natural-language requests into a short execution plan, resolves each step to an installed HR skill, runs only allowlisted read/calculation skills, and combines the results in one response.

It is an orchestration layer over the existing skill registry, not a general-purpose language model. It adds no paid AI API, does not transmit HR content to an external model, and does not create permissions the signed-in user does not already have.

## Runtime flow

1. The base assistant normalizes the user's request and checks pending multi-turn input.
2. The high-priority `super-agent-orchestrate` skill recognizes capability questions or compound requests.
3. The planner splits a request on supported task connectors (for example: “và”, “sau đó”, semicolons, or task-introducing commas).
4. Every step is matched against the existing registered skill list.
5. The skill's existing role gate is checked again before execution.
6. Only the explicit `SAFE_READ_ONLY` allowlist is executed automatically and sequentially.
7. Results and existing non-mutating action buttons are combined into a single response.
8. Unknown, unauthorized, sensitive, approval, and potentially mutating steps are not auto-run. They are reported separately; an authorized user may open the step and follow its existing confirmation flow.

## Safety model

- The planner does not write to Supabase, call external endpoints, execute SQL, or update payroll.
- HR data remains within the signed-in browser session and its existing RLS-scoped application cache.
- Aggregate HR reporting is eligible for multi-step composition; employee-specific records, pay details, approval decisions and changes are not automatically composed.
- Every step passes through the existing `mine()` role check. A user cannot gain HR/manager access by prompting the assistant.
- Existing confirmation cards remain the only path for workflows that write data or approve a request.
- Legal and payroll calculations remain previews; a preview is not a payroll posting or a legal determination.
- At most five steps are planned in one request. Remaining steps are offered as a separate follow-up action.

## Extending the agent

Add a skill through `window.hxAgent.registerSkill({ id, n, d, role, m, run })`.

The `window.hxAgent` interface also exposes:
- `catalog()`: currently available skills for the signed-in user.
- `resolveSkill(query, exclude)`: resolves a query through the existing skill order and returns its authorization state.
- `runSkill(id, query)`: executes a registered skill only after the existing role check.
- `registerSkill(skill)`: accepts `priority: true` for a skill that must run before normal skill matching.

New skills should remain outside the automatic multi-step allowlist by default. Add them to `SAFE_READ_ONLY` only after confirming they neither write data nor expose unnecessary employee-level information. Add regression tests for routing, permission gating, action confirmation, privacy and idempotency whenever a skill is added.

## User-facing behavior

Example compound request:

> Tra cứu Điều 28 Luật BHXH năm 2027 và tính OT 4 giờ ngày thường trên lương 20.000.000 đồng.

The agent can run the legal lookup and overtime preview together. A compound request that includes “xin nghỉ” or “duyệt đơn” will run only any safe aggregate/read-only steps and provide a separate action to continue the leave or approval workflow.

The interface deliberately tells the user when a step was completed, needs a separate action, was blocked by permissions, or could not be recognized. It must never describe a planned or blocked step as completed.


## Session context and result quality (2026-12)

The orchestrator keeps a short-lived, in-memory session context for up to 10 minutes. It is scoped to the signed-in user, role and language. A change in any of those values resets the context. Closing/reloading the browser also clears it.

The context stores only the last skill labels/statuses and pending allowlisted read/calculation task phrases needed for the explicit “continue” action. It does not store raw tool results, employee records, result amounts, or a persistent conversation transcript. There is no localStorage, IndexedDB, or Supabase persistence for this context.

Users can ask “tóm tắt kết quả vừa rồi” to see the last plan's skill names/statuses, or “tiếp tục” to process the next batch of safe read-only steps. Continuation never auto-runs sensitive, unauthorized or mutating work.

Every composed result receives a basic structural/content check: null/empty/error results are marked as failed; known missing-parameter or unresolved-result messages are marked for review. This check is a quality signal, not an independent legal or payroll audit. Each step also explains why its registered skill was selected.


## Multi-agent HR Workforce profiles

The Super Agent now exposes six deterministic specialist profiles over the existing local skill registry:

- **C&B and Payroll** — payslips, payroll previews, gross/net, PIT and overtime.
- **Talent Acquisition and Onboarding** — interview kits and onboarding plans.
- **Social Insurance and HR Legal** — legal library, BHXH/BHYT/BHTN previews, registration deadlines and compliance dates.
- **HR Operations** — leave, attendance, contract expiry, policy lookup and routine HR tasks.
- **People Analytics** — aggregate headcount and workforce reporting.
- **Governance and Control** — performance review templates and HR process review.

The selected existing skill ID determines the specialist profile. A response identifies the assigned profile and summarizes which profiles participated in a compound plan. The capability view lists only profile skills present in the signed-in user's existing catalog.

These are **deterministic specialist profiles, not six independent AI models or six new chatbots**. They add no database objects, external AI calls, background agents or permissions. The specialist map is descriptive routing metadata only: every actual skill still passes through the existing role gate, and only the existing `SAFE_READ_ONLY` allowlist can run automatically. Leave submission, approvals, employee-level lookups and other sensitive or mutating actions remain separate actions with their existing confirmation and authorization flow.

Prompt text cannot override the allowlist or `mine()` permission checks. A request that mixes an aggregate report with a restricted action may execute only the permitted read-only report; the restricted step remains blocked or requires the existing separate action.
