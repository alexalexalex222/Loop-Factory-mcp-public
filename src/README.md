# What every file here is for

## The rule test

`cli.mjs` is the front door for every command. The rest is in `try/`.

| File | What it does |
|---|---|
| `try/command.mjs` | `try`, from a sentence to a page |
| `try/trim.mjs` | `trim`: could these rules go? |
| `try/save-case.mjs`, `try/history.mjs` | `save-case`: a job from something you fixed, or from your git history |
| `try/cases.mjs`, `try/jobs.mjs` | list the jobs, and read them |
| `try/recheck.mjs` | `recheck`: go over a finished test again without a model |
| `try/plan.mjs` | everything that is decided before the first run |
| `try/placebo.mjs` | writes the neutral text |
| `try/parts.mjs` | takes a rules file apart into its rules |
| `try/session.mjs` | runs the plan, a few agents at a time |
| `try/once.mjs` | one agent, one job, in a fresh folder that is thrown away |
| `try/agents.mjs` | how to start Claude Code and Codex, and how to read what they did |
| `try/folder.mjs`, `try/held.mjs` | the throwaway folder and what keeps everything inside it, and how any program is started on the leash |
| `try/check.mjs`, `try/changes.mjs` | runs the hidden check, and works out what changed |
| `try/math.mjs` | all the arithmetic |
| `try/answer.mjs` | turns the numbers into words |
| `try/page.mjs`, `try/page/` | draws the page |
| `try/tool.mjs` | the same test as a tool for your agent |
| `try/oops.mjs` | errors a person can fix, shown as a sentence |

## Used by both halves

| File | What it does |
|---|---|
| `server.mjs` | the MCP server |
| `find-command.mjs`, `process-launch.mjs` | find an agent on this computer, and start it without a shell |
| `leash.mjs`, `process-tree-runner.mjs` | end an agent, and everything it started, when its time is up. The second is for Windows |
| `mask.mjs` | blanks out keys before anything is saved |
| `terminal.mjs`, `util.mjs`, `constants.mjs` | small helpers and fixed facts |

## The factory

| File | What it does |
|---|---|
| `engine.mjs` | every campaign tool, and every reason to refuse one |
| `tools.mjs` | what those tools are called and what they take |
| `supervisor.mjs` | drives a campaign without an agent in charge |
| `campaign-inbox.mjs`, `campaign-scheduler-state.mjs` | work you add while it runs, and where it was if it has to restart |
| `workflow-prompts.mjs` | what an ordinary campaign says to its agents: follow this workflow, change it, or look for one |
| `executor.mjs`, `schemas/` | starts the agents of a campaign, only if you allowed it, and the shape their answers must have |
| `models.mjs`, `host.mjs` | which models may be used, and which agents are installed |
| `loops.mjs`, `store.mjs`, `state-home.mjs` | the bundled loops, the saved files, and where those are |
| `measure.mjs`, `scorecard.mjs`, `integrity.mjs`, `baseline-integrity.mjs` | work out a score from saved output, compare it, and catch tricks and weak originals |
| `real-test.mjs`, `run-verifier.mjs` | the strict test, and the check of it afterwards |
| `review-decisions.mjs` | ties your answer to exactly what you looked at |
| `dashboard.mjs`, `dashboard/`, `console.mjs`, `report.mjs` | the dashboard, the numbers on it, and the written report |
| `skill-schema.mjs`, `skill-match.mjs` | your own skills, kept in sections so an agent can fetch one |
