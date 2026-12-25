# The recursive research

Until December 2026 most of this repository was an experiment: can a tool improve the way it comes up with improvements? That code is no longer here. This page says what it was, why it went, and where to find it.

## What it tried

Loop Factory tests a change to a workflow against the original and a placebo. The research went one level up. It kept a record of which kinds of change had worked, used that record to suggest the next change, and then tested whether changing the record itself led to better suggestions.

A model could propose at most three small, typed edits to the mechanism. It could not touch the tests, the goal or the approval. Each edit was compared with the mechanism before it, with a placebo edit, and with no memory at all: five tasks, three repeats and four groups, so 60 model calls. Only an edit that passed got five fresh tasks and 60 more calls.

## What came out

No result we can show you. The machinery had tests and the tests passed, but this repository never held a live campaign in which a recursive change helped, and the README said so.

We did find out that the design was too small to answer its own question. It first counted three repeats of each of five tasks as fifteen separate results, which made it look more certain than it was. Counted properly, five tasks can never give a p-value below 0.03125. A campaign of two or more generations needed a lower one than that before it was allowed to use what it had learned. So it could take notes and never act on them.

That lesson is in what replaced it. In `loop-factory try` the job is the thing that counts, repeats only make each job steadier, and the smallest effect a test could notice is worked out and shown before anything is spent.

## Why it went

It was switched off by default and nothing in the everyday tool needed it. Taking it out removed about 40,000 of the 57,000 lines of source and scripts. It made the rest hard to read and hard to trust.

## Where it is

In the history of this repository, complete, with its tests and papers, at commit [`d090519`](https://github.com/alexalexalex222/Loop-Factory-mcp-public/tree/d090519):

```bash
git checkout d090519
```

| Look at | For |
|---|---|
| [`docs/RECURSIVE_HARNESS_V2.md`](https://github.com/alexalexalex222/Loop-Factory-mcp-public/blob/d090519/docs/RECURSIVE_HARNESS_V2.md) | the last design |
| [`docs/IMPROVEMENT_MEMORY.md`](https://github.com/alexalexalex222/Loop-Factory-mcp-public/blob/d090519/docs/IMPROVEMENT_MEMORY.md) | how it kept its record |
| [`docs/ADAPTIVE_TRANSFER_STUDY_V1.md`](https://github.com/alexalexalex222/Loop-Factory-mcp-public/blob/d090519/docs/ADAPTIVE_TRANSFER_STUDY_V1.md) | the study that was meant to test it on new tasks |

The July tests that are still in this repository were a different thing: one change to one workflow, tested against a placebo. [Read the July 19 test](replay/index.html).
