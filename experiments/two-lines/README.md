# Two lines people really use

Two things are tested here with the `try` command, just as anyone would use it:

1. "Always write a failing test before you fix a bug."
2. `reasoning-swarm.md`, our own skill for hard bugs, whole.

**The answer: we couldn't tell, for either one.**

| Jobs done right, of 42 | no rules | placebo | with it | Likely difference in 100 jobs |
|---|---|---|---|---|
| The failing-test line | 28 | 29 | 31 | somewhere between 11 fewer and 23 more |
| Our skill | 28 | 27 | 23 | somewhere between 30 fewer and 9 more |

What we can say:

- **The failing-test line is obeyed.** The agent wrote a test before the fix in every run that had
  the line, against 7% of runs without it and 17% with the placebo. Whether the work came out
  right more often because of it, this test was too small to say.
- **Our skill did not show that it helps here.** Its number is the lowest in the table. That could
  still be luck. A typical job also took about 55% longer (all jobs together 36%), and
  that gap is wider than luck.

That is 210 runs of Claude Code with `claude-haiku-5-5`, on 25 December 2026, none lost. The
whole page is [`result/result.html`](result/result.html). It works offline, so open it from your clone.

## How it was done

The jobs are the 21 small ones that come with the tool. Thirteen of them were tuned to be
hard enough. Eight were held back and never tuned. The plan in `result/plan.json` was committed
before the first run. It has the exact words of every rules file, what counts as helped, and
the smallest effect the test could notice, which is about 30 jobs in 100. The runs were started
from an empty folder with `npx github:alexalexalex222/Loop-Factory-mcp-public`, so this is the
tool anyone gets.

On the eight held-back jobs alone, the line was 3 in 100 ahead of the average of the other two
groups and our skill 9 ahead. On the thirteen tuned ones the line was 8 ahead and our skill 23
behind. Groups this small swing a lot, so don't read an answer into them.

## Three things to know about the runs

- **One agent looked for the answers.** The agent can see which folder it may not read. In one run
  with our skill (`two-notes-at-once/line-2/2`) it ran commands that list the names in that folder
  and in the folder of the tool. The record keeps the first 300 characters of every command, and
  none of them opens a file there. All ten runs of that job came out right, in every group, so the
  answer is the same with or without that run. It is counted, because leaving a run out after
  seeing the result was not in the plan. The tool now sets such a run aside and tries again.
- **One job sent agents looking around the computer.** `folder-next-door` speaks of a folder called
  `/plans`. In 8 of its 10 runs the agent looked for it on the disk, and 4 of those listed the top
  of the disk or the home folder. In the other 200 runs no recorded command did that. Since then
  every job ends with one more sentence: everything needed is in the project. In six new runs of
  this job with that sentence, no agent looked outside the project. Those six are not saved here.
- **One sentence was taken out.** In `folder-next-door/placebo-2/2` the agent's last message named
  folders on the computer it ran on. `result/runs.jsonl` says where the sentence was. Nothing
  else in the file was changed.

## Work it out again

This runs every check again on the saved work, without a model:

```bash
node src/cli.mjs recheck experiments/two-lines/result
```

The test was planned with this command:

```bash
loop-factory try "Always write a failing test before you fix a bug." experiments/two-lines/reasoning-swarm.md \
  --model claude-haiku-5-5 --runs 2 --at-once 3
```

The same command now gives every agent that extra sentence, so don't compare its numbers with these.

Other well-known lines, such as "You are a senior software engineer" and "Think step by step",
have been tested in public by others, so they are not repeated here.
