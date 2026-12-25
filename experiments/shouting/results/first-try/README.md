# The first design, stopped after 14 runs

The first version of this test gave every run a rules file with only two rules in it. The trial
was meant to be 54 plain runs, with nothing shouted, to find the jobs where the model breaks a
rule. After 13 runs the model (claude-haiku-5-5) had broken 2 of 26 rules. Shouting can't improve
on a rule that is already kept, so the trial was stopped at 14 runs and the test was designed
again, with one longer rules file like the ones people really have.

- `plan.json`: what the trial was going to do.
- `runs.jsonl`: the 14 runs, with every file the agent changed.

The two-rule checks are in the git history, at commit 3051562. No run in this folder is used in
the result.
