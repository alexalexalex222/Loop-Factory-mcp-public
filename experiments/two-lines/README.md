# Two lines people really use

Two things are tested here with the `try` command, just as anyone would use it:

1. "Always write a failing test before you fix a bug."
2. `reasoning-swarm.md`, our own skill for hard bugs, whole.

The jobs are the 21 small ones that come with the tool. Thirteen of them were tuned to be
hard enough. Eight were held back and never tuned. The plan in `result/plan.json` is committed
before the first run. It has the exact words of every rules file, what counts as helped, and
the smallest effect the test could notice.

**This test has not been run yet, so there is no result here.**

Other well-known lines, such as "You are a senior software engineer" and "Think step by step",
have been tested in public by others, so they are not repeated here.

```bash
loop-factory try "Always write a failing test before you fix a bug." experiments/two-lines/reasoning-swarm.md \
  --model claude-haiku-5-5 --runs 2 --at-once 3
```
