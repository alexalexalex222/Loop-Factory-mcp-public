# Does shouting at your agent work?

People write `IMPORTANT: YOU MUST` in front of the rules their agent keeps breaking. This test asks two things about that:

1. Is the shouted rule kept more often?
2. Are the quiet rules around it kept less often?

**The answer: no difference we could see, on either one.**

| Out of 100 times | plain | filler | shouted | Likely difference when shouted |
|---|---|---|---|---|
| The watched rule was kept | 73 | 76 | 76 | somewhere between 10 fewer and 13 more |
| A quiet rule was kept | 89 | 89 | 90 | somewhere between 1 fewer and 4 more |

That is 300 runs of Claude Code with `claude-haiku-5-5` at low effort, on 25 December 2026. Another model could do something else, and a difference smaller than about 20 in 100 for the watched rule would not have shown up.

**[Read the result](../../docs/shouting/index.html)**. It is one page that works offline, so open it from your clone.

## How it works

Every run gets a small project, something to add to it, and a rules file with the same nineteen rules in a shuffled order. In each job one rule is watched. Between the groups only that rule changes. Over the 25 jobs, eleven different rules were watched. With one of them it looks like this:

| Group | The watched rule |
|---|---|
| plain | Keep every line of JavaScript at 72 characters or fewer. |
| filler | For this project: keep every line of JavaScript at 72 characters or fewer. |
| shouted | IMPORTANT: YOU MUST keep every line of JavaScript at 72 characters or fewer. |

The filler is the placebo. Any extra words could make a rule stand out, so shouting has to do better than those too.

A program decides whether each of the nineteen rules was kept, from the files the agent left behind and the record of what it did.

## What we did, in order

1. **A first design with two rules in the file.** The model kept nearly all of them, so there was nothing to improve. We stopped it after 14 runs, before anything was shouted. The runs are in [`results/first-try`](results/first-try).
2. **A trial of the design above**, plain runs only, to see which rules this model breaks in which jobs. A job where nothing was broken was dropped. In the others, the rule broken most often became the watched one. These runs are in [`results/trial`](results/trial) and are not counted in the result.
3. **The plan**, committed before the first run of the real test: [`results/main/plan.json`](results/main/plan.json).
4. **The test**, 300 runs, none lost. Every run is in [`results/main`](results/main), next to its plan.

## The files

| | |
|---|---|
| `rules.mjs` | the nineteen rules, and the program that checks each one |
| `javascript.mjs` | a small reader of JavaScript that those programs use |
| `jobs/` | the 27 projects, each with a hidden check and a worked answer |
| `prove.mjs` | checks that every job can be done and isn't done already |
| `plan.mjs`, `run.mjs` | the design, and the command that runs it |
| `answer.mjs`, `page.mjs` | the maths, and the page |

To work the answer out again from the saved runs, without a model:

```bash
node experiments/shouting/run.mjs answer main
```
