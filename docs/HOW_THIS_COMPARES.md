# How this compares

Read on December 1, 2026. Each line says only what the linked page says. Where a page is silent, so are we.

- **[GEPA](https://github.com/gepa-ai/gepa)** searches for better prompts automatically. It gives the proposing model full execution traces and evaluator feedback, and keeps a Pareto frontier of candidates that do well on different tasks. Improved candidates enter the pool without a person approving them. Loop Factory proposes less and gates more: one change, a placebo edit beside it, and a person at the end.
- **[MLflow Prompt Registry](https://mlflow.org/docs/latest/genai/prompt-registry/manage-prompt-lifecycles-with-aliases/)** makes a prompt version immutable, and promotes or rolls back by pointing an alias such as `production` at another version. Loop Factory's custom loops end the same way: a new version, with the earlier one kept to go back to. The alias guide does not describe a test a version must pass first.
- **[Argo Rollouts](https://argoproj.github.io/argo-rollouts/features/analysis/)** runs metric checks during a canary, sends traffic back to the stable version when they fail, and can pause until a person promotes. That is the closest relative of Loop Factory's separate states: eligible, queued for review, applied, rolled back. Argo measures live traffic. Loop Factory replays saved files.
- **[Recuris](https://github.com/Gen-Verse/Recuris)** patches one component of an agent's skill memory from traces of failed runs, and admits a patch "by paired held-out arithmetic and nothing else". Loop Factory also compares in pairs. It adds a placebo arm and admits nothing automatically.
- **[HyperAgents](https://arxiv.org/abs/2603.19461)** puts the task agent and the meta-agent in "a single editable program", so the agent can edit its own improvement procedure. Loop Factory's Recursive V2 is far narrower: a few typed changes to a fixed mechanism, with the evaluator and the approval kept where a candidate cannot write.

None of the pages we read describes a placebo edit run beside the real change. That is the part of Loop Factory we would most like others to copy.
