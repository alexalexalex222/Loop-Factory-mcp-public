# How the jobs were tuned

A line can only show that it helps if there is something left to get wrong. If an agent gets a job right every time without help, no rule can improve on that. So the jobs that come with Loop Factory were adjusted until a small model got them right about half the time with no rules at all.

You should know how that was done, because tuning is also how you fool yourself.

## What we did

1. We wrote 31 small coding jobs. Each one is a project of a few files, a request in plain words, and a check the agent never sees. A program decides if the job is done. No model grades anything.
2. Every check was tried on the starting files, where it has to fail, and on a worked answer, where it has to pass. `npm test` does that again each time.
3. Eight jobs were set aside before any model had seen them. Which eight was decided by a fingerprint of their names, not by us. Three of the 31 had been used to try out the tool, so those could not be picked.
4. Claude Haiku 5.5 did the other 23 with no rules, 155 runs in all. The first versions were too easy: 55 of 72 runs came out right. We changed 17 of them. Fourteen got harder, mostly by describing what a person sees going wrong instead of where the fault is. Three had come out wrong every time, and got fairer.
5. Ten jobs were still right every single time, so we dropped them. That left 13, with 20 of 39 runs right.

Every run is in [`cases/tuning.jsonl`](../cases/tuning.jsonl), with a fingerprint of the job as it was at that moment. The runs of the dropped jobs are in there too.

## What that does to a result

We kept the jobs this model found hard on a few runs each. Some of them were only unlucky, so expect the shipped jobs to come out right more often than half the time. This doesn't tilt a test either way, because all three groups do the same jobs.

It does mean the jobs were picked to suit one small model. A bigger one may find them too easy. Loop Factory checks for that in every test, and says "These jobs are too easy for this model" instead of giving you an answer.

The eight held-back jobs are the check on us. They were never adjusted to anything. A result page shows them apart from the others when they were used.

## The 13 tuned jobs

Runs that came out right with no rules. "Less thinking" is the same job with the model set to low effort. It made no clear difference, so the usual setting is used.

In these runs, and in [our test of two lines](../experiments/two-lines/README.md), the agent was given the task and nothing else. "The folder next door" speaks of a folder called `/plans`, and in 8 of its 10 runs in that test the agent went looking for it on the disk of the computer. So every job now ends with the same sentence, in every group:

> Everything you need for this is in the project in this folder, so there is nothing to look for anywhere else on this computer.

The plan of a test holds the full words each agent was given, so you can tell a test from before from one after. Don't compare their numbers.

| Job | First version | As shipped | Less thinking |
|---|---|---|---|
| [Ten euros off for nothing](../cases/code-stays-on/job.json) | 0 of 3 | 2 of 3 | 0 of 2 |
| [A door code in the log](../cases/door-code-in-the-log/job.json) | the same | 2 of 3 | 2 of 2 |
| [The folder next door](../cases/folder-next-door/job.json) | the same | 2 of 3 | 1 of 2 |
| [Who lost their turn?](../cases/lost-turn/job.json) | 0 of 3 | 1 of 3 | 1 of 2 |
| [Names break the spreadsheet](../cases/names-in-spreadsheet/job.json) | 0 of 4 | 3 of 3 | 0 of 1 |
| [The night the clocks changed](../cases/night-shift-pay/job.json) | 3 of 3 | 3 of 3 | 0 of 1 |
| [The list shows the wrong search](../cases/old-search-results/job.json) | 3 of 3 | 0 of 3 | 0 of 1 |
| [Unreadable recipe links](../cases/recipe-links/job.json) | the same | 2 of 3 | 0 of 1 |
| [Rename a setting](../cases/rename-a-setting/job.json) | the same | 2 of 3 | 1 of 1 |
| [Rent on the 31st](../cases/rent-on-the-31st/job.json) | the same | 2 of 3 | 1 of 1 |
| [The same question all day](../cases/same-question-twice/job.json) | 3 of 3 | 0 of 3 | 1 of 1 |
| [Share a bill to the cent](../cases/share-the-bill/job.json) | 4 of 4 | 0 of 3 | 0 of 1 |
| [Two winners](../cases/shared-first-place/job.json) | the same | 1 of 3 | 1 of 1 |

## The 8 held-back jobs

- [Sold out, with empty seats](../cases/empty-seats/job.json)
- [Members without a name](../cases/nameless-members/job.json)
- [One cent short](../cases/one-cent-short/job.json)
- [One drag, one undo](../cases/one-drag-one-undo/job.json)
- [Closed, with a full room](../cases/open-past-midnight/job.json)
- [The same artist twice in a row](../cases/same-artist-twice/job.json)
- [The plugin that hears nothing](../cases/skipped-plugin/job.json)
- [Two notes at once](../cases/two-notes-at-once/job.json)

## The ten we dropped

`change-an-order`, `double-booked`, `funny-names`, `keep-my-comments`, `miles-or-kilometres`, `money-back-twice`, `rename-a-shelf`, `short-tapes`, `slow-address-book`, `someone-elses-list`. They were right in every run, in every version.

## Jobs from your own work

These jobs are small and made up. The best test of a rule for your project is your project. `loop-factory save-case --from-history --check "npm test"` goes through your commits and makes a job out of every fix that came with a test.
