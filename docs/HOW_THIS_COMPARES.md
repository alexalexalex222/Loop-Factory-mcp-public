# How this compares

## Testing a line in your rules

Read on December 25, 2026. Each line says only what the linked page says. Where a page is silent, so are we.

- **[`claude plugin eval`](https://code.claude.com/docs/en/plugin-evals.md)** is built into Claude Code and tests a plugin. You write the cases, or have Claude propose them, and it runs each one with the plugin and without it, three times by default. It reports the difference between the two scores. Checks can be a program or a second model. If you make plugins, start there. `loop-factory try` tests a sentence or a rules file, brings its own jobs, never lets a model grade, adds a placebo, and says how sure the answer is.
- **[promptfoo](https://www.promptfoo.dev/docs/guides/evaluate-coding-agents/)** tests coding agents from a config file you write, with many agents, many kinds of checks and a repeat option. It can do far more than this tool. Its guide for coding agents tells you to include a baseline and to repeat runs, and leaves the design of the comparison to you.

Neither page describes a placebo, or says how large a difference has to be before it means something. Those are the two things `try` is for.

## Improving a workflow

Read on December 1, 2026, in the same way.

- **[GEPA](https://github.com/gepa-ai/gepa)** searches for better prompts automatically. It gives the proposing model full execution traces and evaluator feedback, and keeps a Pareto frontier of candidates that do well on different tasks. Improved candidates enter the pool without a person approving them. Loop Factory proposes less and gates more: one change, a placebo edit beside it, and a person at the end.
- **[MLflow Prompt Registry](https://mlflow.org/docs/latest/genai/prompt-registry/manage-prompt-lifecycles-with-aliases/)** makes a prompt version immutable, and promotes or rolls back by pointing an alias such as `production` at another version. Loop Factory's custom loops end the same way: a new version, with the earlier one kept to go back to. The alias guide does not describe a test a version must pass first.
- **[Argo Rollouts](https://argoproj.github.io/argo-rollouts/features/analysis/)** runs metric checks during a canary, sends traffic back to the stable version when they fail, and can pause until a person promotes. That is the closest relative of Loop Factory's separate states: eligible, queued for review, applied, rolled back. Argo measures live traffic. Loop Factory replays saved files.
- **[Recuris](https://github.com/Gen-Verse/Recuris)** patches one component of an agent's skill memory from traces of failed runs, and admits a patch "by paired held-out arithmetic and nothing else". Loop Factory also compares in pairs. It adds a placebo arm and admits nothing automatically.
- **[HyperAgents](https://arxiv.org/abs/2603.19461)** puts the task agent and the meta-agent in "a single editable program", so the agent can edit its own improvement procedure. Loop Factory once tried a far narrower version of that idea and took it out, because it never had a result to show ([what we learned](RESEARCH.md)).

None of the pages we read describes a placebo edit run beside the real change. That is the part of Loop Factory we would most like others to copy.
