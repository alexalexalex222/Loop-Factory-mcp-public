# The factory

`loop-factory try` answers one question about one line. The factory is the older and bigger half of this repository. You give it a workflow, a few cases and the right answer to each. It has one agent write a changed version of the workflow, has others follow the original and the changed one on the same cases, and counts the right answers. A version that does better waits for your yes or no.

It never approves anything itself, and it never edits your files. When you approve a change, the new text is saved as a plain file for you to copy.

Until December 25, 2026 this part did not do what this page said. An ordinary campaign never showed its agents the workflow, so what it measured meant nothing. The strict test did show it. In both, approving a change saved nothing.

- [Start a campaign](#start-a-campaign)
- [Stop it](#stop-it)
- [The dashboard](#the-dashboard)
- [What it refuses to believe](#what-it-refuses-to-believe)
- [Use it from your agent](#use-it-from-your-agent)
- [Your own loops](#your-own-loops)
- [The strict test](#the-strict-test)
- [Where things are kept](#where-things-are-kept)

## Start a campaign

```bash
git clone https://github.com/alexalexalex222/Loop-Factory-mcp-public.git
cd Loop-Factory-mcp-public
SUPER_LOOP_ALLOW_EXEC=1 node scripts/run-campaign.mjs --config examples/campaign.json --max-batches 5
```

This starts real agents on your own plan. Without `SUPER_LOOP_ALLOW_EXEC=1` it refuses to start any.

[`examples/campaign.json`](../examples/campaign.json) is a real one to try and to copy. It has a code review checklist that sends good code back over small things, and fourteen small code changes. Eight of them have one line that breaks something, six are fine. A review counts when the decision and the line are both right. In one run with Claude Haiku 5.5 the original scored 64 out of 100. Both changes that were tried scored 100, with answers about a quarter longer.

What goes in the config:

| | |
|---|---|
| `task` | What the workflow is for, in a sentence. |
| `routes` | Three to five models. Each one follows every version once. Naming the same model three times is fine. |
| `targets` | The workflow, as `{ "kind": "improve", "saveAs": "code-review", "baselineContent": "..." }`. It needs at least three headings and about 150 words. |
| `benchmark.cases` | The work to do with it. Every agent that follows the workflow sees all of them. |
| `benchmark.oracle` | The right answer to each case. No agent ever sees this. |
| `benchmark.negativeControl` | A bad answer that has to fail, such as approving everything. If it passes, the campaign doesn't start. |

The agent that writes a change sees the workflow and its score. It never sees the cases, so it can't write the answers into the text. The agents that follow a version aren't told which one they have. All of them start in an empty folder, without your own rules, skills, tools or servers.

A round is one change: one run to write it and three to five to test it. The original is run three to five times at the start. So `--max-batches 5` with three models comes to 23 runs.

Three runs of each is a small test, and the best of several tries is partly luck. Read a change that did better before you trust it, and use cases like the ones you have trouble with.

To have it look for workflows first, add `{ "kind": "mine" }` to the targets and name the files to look in as `"evidenceSources": ["notes/release.md"]`, as paths from the folder of the config file. The agent that looks gets the text of those files and nothing else. What it finds is tested with your cases, so give it cases that fit.

`--max-batches` ends it after that many rounds. Without it, and with `"remineOnEmpty": true`, a campaign keeps going. When its work runs out it looks through the files you named once more. When that turns up nothing new it goes idle: it starts no model until you add work to `inbox-targets.json` in the folder of that run.

To see the whole thing work without a model, run `npm run demo`.

## Stop it

You are the only stop. Any of these ends the campaign and every agent it started:

- Ctrl-C where it runs
- the Stop button on the dashboard, which stops every campaign at once
- a stop file, if you gave it one with `--stop-file`

None of the tools a model gets can press Stop or Start. After Stop, nothing starts until you press Start again. A decision you made is kept, and if the process dies halfway through installing something you approved, the restart finishes that one install and doesn't do it twice ([how that is tested](restart-invariant.md)).

## The dashboard

A campaign you start opens it, on this computer only, at `http://127.0.0.1:8787`. To look at it without starting anything, run `node src/cli.mjs dashboard`.

It shows what waits for your answer first: what the change does to the text, line by line, and what was measured. An answer is tied to exactly what you looked at. If the change is different by the time your answer is used, the answer doesn't count.

While the campaign runs, it uses your answer between two steps. Once it has ended, the dashboard does so at once, and shows where the new text is saved.

## What it refuses to believe

- a model that says its own change is better
- a score a model typed, instead of one worked out from saved output
- a change measured against a weak original
- a result whose saved output no longer matches its fingerprint
- a win whose scores don't come out the same when they are worked out again from the saved answers
- a model that asks to approve its own work

Each refusal comes with a code and a sentence that says what to do next. All of them are in `BLOCK` in [`src/constants.mjs`](../src/constants.mjs).

A change can only win on a number the tool worked out itself. If "better" can't be decided by a program, the result goes to you as a question, marked as not measured.

## Use it from your agent

```bash
claude mcp add loop-factory -- npx -y github:alexalexalex222/Loop-Factory-mcp-public mcp --factory
codex mcp add loop-factory -- npx -y github:alexalexalex222/Loop-Factory-mcp-public mcp --factory
```

That gives your agent the rule test and the campaign tools. Leave out `--factory` and it only gets the rule test, which is the better place to start. Files for other agents are in [`examples/mcp`](../examples/mcp).

The order of a campaign, one tool at a time:

| Step | Tool |
|---|---|
| Say what it is for. It asks a few questions once. | `initialize_loop_run` |
| Read a loop one section at a time. The next section opens when the last one has evidence. | `loop_start`, `observation_record`, `request_next_phase` |
| Save the original. It can't be changed afterwards. | `artifact_record` |
| Decide how changes are scored, and freeze it. | `benchmark_propose`, `benchmark_select` |
| Measure the original. | `benchmark_run` |
| Write down three to five changes to try. | `register_hypotheses` |
| Test one, with three to five runs. Save the changed workflow first and name it in the test, or there is nothing for an approval to save. | `test_hypothesis`, or `execute_full_test` to have it start the agents |
| Check the result again from the saved files. | `reverify_run` |
| Ask for it to be approved. It goes to your dashboard. | `promotion_request` |

`campaign_status` says where it stands, and `report_export` writes it up. The server lists the rest with a description of each.

Agents end their turn when they think they are done, and a campaign isn't done until you say so. Claude Code and Codex can keep going with `/goal`. For an agent without anything like it, paste [`examples/rules/super-loop-continuation.md`](../examples/rules/super-loop-continuation.md) into its rules, or use the campaign command above, which doesn't need an agent to drive it. What we know about each agent is in [`hosts/registry.json`](../hosts/registry.json). Entries with `"verified": false` are our reading of their docs and have not been tried.

## Your own loops

Two loops come with it: one that finds workflows in recorded sessions (`strip-miner`) and one that improves a workflow (`loop-de-loop`). Both are plain text in [`loops`](../loops), and the server won't start if either was changed.

Add your own with the `loop_register` tool. It is saved on your computer with a fingerprint and versions, and can't replace either of the two.

## The strict test

For a result you want to publish there is a stricter mode. It allows five findings and ten attempts, uses one model for everything, and needs a frozen set of real cases, a check that a known wrong answer fails, and your approval of the exact plan.

Copy [`examples/real-test-5x10.template.json`](../examples/real-test-5x10.template.json), replace everything in brackets with real facts, and run:

```bash
node scripts/run-campaign.mjs --real-test --config my-test.json --run-id my-test
```

The first run starts nothing. It prints what is missing, or the fingerprint of the plan. Read the plan, then run it again with that fingerprint:

```bash
SUPER_LOOP_ALLOW_EXEC=1 node scripts/run-campaign.mjs --real-test --config my-test.json --run-id my-test --approved-plan <fingerprint>
```

Five findings with two attempts each, and at least three runs for every original and every attempt, comes to 45 runs or more. Afterwards, check the whole thing again from the saved files, without a model:

```bash
node scripts/verify-run.mjs --run my-test
```

An experiment can be valid and still find nothing. Both are reported, separately.

## Where things are kept

| | |
|---|---|
| macOS | `~/Library/Application Support/Loop Factory` |
| Linux | `$XDG_STATE_HOME/loop-factory`, or `~/.local/state/loop-factory` |
| Windows | `%LOCALAPPDATA%\Loop Factory` |
| in a clone of this repository | `.super-loop` in that folder |

Set `SUPER_LOOP_HOME` to keep it somewhere else. Everything is plain files, nothing is sent anywhere by Loop Factory itself, and the agents it starts talk to their own provider as they always do.
