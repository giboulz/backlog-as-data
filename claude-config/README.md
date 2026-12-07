# claude-config (verbatim)

This folder mirrors `~/.claude` — the Claude Code configuration directory the
whole system lives in, published as it runs.

**It is in French.** These are prompts read by a model, not documentation for
you: the skills, the sub-agents' manuals and the maturation method are the files
the harness loads, and the tests in [`__tests__/`](__tests__/) assert their
French text. English translations of part of it are in
[`../reading/`](../reading/), labelled as the reading copies they are, and the
[root README](../README.md) explains every concept in English.

To install it, follow [Route C](../README.md#route-c--the-whole-pipeline). Do not
copy the whole folder blindly — step 6 in particular asks you to read
[`CLAUDE.md`](CLAUDE.md) and cut what belongs to someone else's projects.

## What is where, and who reads it

| Path | Reader | What |
|---|---|---|
| [`commands/`](commands/) | the harness, as slash commands | The eighteen skills. `sdd-run-ticket` orchestrates a ticket end to end; `sdd-run-lot` runs a whole batch through mature → main → run, one ticket after another; `suivi` keeps the wave plan above the tickets, rendered as a local page; `mature` writes specs and doses the triplet; `send` integrates; `deploy` ships; `backlog` maps conversational intent to CLI verbs; `reflect` mines the friction log; `improve-skill` runs in a young skill; `worktree-clean`, `sync`, `sync-all` keep the worktrees honest; `go` launches one lane of a wave plan in a linked conversation; `cloture` closes a conversation before it is archived; `refonte-ecran` and `axes-site` redesign a screen and set the site's interface rules, outside the ticket loop; `deploywithchangelog` and `fastship` are two small delivery variants |
| [`prompts/`](prompts/) | the **sub-agents themselves** | Their manuals, read at the start of their own run — implementer (same-repo, cross-repo), reviewer, aggregator, escalation writer. Not injected by the caller: the spawn prompt carries variables and a pointer, and the sub-agent resolves and reads the file itself |
| [`steps/`](steps/) | the orchestrator | Sections of a skill read **conditionally**: for `sdd-run-ticket`, the cross-repo branch, the aggregation body at dosage `deep`, the escalation step, the Agent-refusal rollback; three bodies of `mature`; the templates and shared review of `refonte-ecran` and `axes-site` |
| [`rules/`](rules/) | the orchestrator, by path scope | The maturation method — loaded when a spec file is opened, not on every session — and two rules for the `suivi` renderer |
| [`docs/`](docs/) | a human, on demand | Reference text moved out of `mature` and `sdd-run-ticket`: no run loads it |
| [`agents/`](agents/) | the harness, when spawning | The eight agent definitions. Five implementer tiers, the pinned reviewer, the pinned escalation writer and the pinned screen reviewer. **Generated**, and asserted against their generator by a test |
| [`hooks/`](hooks/) | the harness, at session start | An optional hook that fast-forwards a session worktree onto the local `main` |
| [`.claude/`](.claude/) | `/send`, `/deploy` | This repository's own delivery config: `flow.json` turns on the scripted `/send`, `deploy.md` says the push is the delivery |
| [`CLAUDE.md`](CLAUDE.md) | every session, always | The doctrine. Loaded on every session of every project and injected into every sub-agent — which is why it has its own size ceiling |
| [`tools/`](tools/) | scripts, invoked by the skills | `sdd/preflight.mjs` resolves every guard deterministically, `sdd/gate.mjs` records the review gate's facts, `sdd/points-d-arret.json` inventories every stopping point; `sdd/sonde-porteurs.mjs` is `mature`'s origin probe; `flow/` is `/send` and `/deploy` as scripts, with the lock on `main`; `rebase/regen-generated.mjs` resolves conflicts confined to generated backlog files; `suivi/` renders the wave plan; `cloture/` gathers what `/cloture` checks; `refonte-ecran/` takes screenshots, `axes-site/` numbers interface principles; `agent-defs/generate.mjs` writes the definitions above; `review-log/` and `sdd-push/` are the measurement chain |
| [`memory/`](memory/) | the harness, at session start | The durable-memory index and the candidate tier's README — the capture half of the retro loop |
| [`__tests__/`](__tests__/) | you | 85 coherence tests, 6 helpers, 50 fixtures. Every "asserted by a test" claim in the root README points here |
| [`.gitattributes`](.gitattributes) | git | Worth reading on its own: every entry is a dated CRLF incident with its cause, closed by a universal `* text=auto eol=lf` lock |

## Running the tests

```bash
npm ci
npm test
```

Against this repository as published you get **5,222 passing and 0 failing, in
85 files**. The ticket archive (`specs/`) and the installed CLI bundle
(`tools/backlog/backlog.mjs`) are both published, because a third of these tests
assert against them — so a green run *is* the target here, and any failure is a
real problem with your copy.
