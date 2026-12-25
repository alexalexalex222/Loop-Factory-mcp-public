# Does shouting at your agent work?

People write `IMPORTANT: YOU MUST` in front of the rules their agent keeps breaking. This test asks two things about that:

1. Is the shouted rule kept more often?
2. Are the quiet rules around it kept less often?

**[Read the result](../../docs/shouting/index.html)**. It is one page that works offline, so open it from your clone.

## How it works

Every run gets a small project, something to add to it, and a rules file with the same nineteen rules in a shuffled order. In each job one rule is watched. Between the groups only that rule changes:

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
4. **The test**, in [`results/main`](results/main).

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
