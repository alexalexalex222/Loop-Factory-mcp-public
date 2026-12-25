# Loop Factory

Find out if a line in your coding agent's rules does anything.

People fill `CLAUDE.md` and `AGENTS.md` with lines like "think step by step" and "IMPORTANT: YOU MUST write tests first". It's hard to know whether a line like that changes the work. Loop Factory finds out. It gives your own agent the same small coding jobs three ways: without the line, with it, and with a placebo of the same length. A program decides whether each job came out right.

```bash
npx github:alexalexalex222/Loop-Factory-mcp-public try "Write the test first."
```

You need Node.js 22 or newer, and [Claude Code](https://code.claude.com/docs) or [Codex](https://developers.openai.com/codex) signed in. It uses the plan or key your agent already uses. Before it starts it tells you how many runs that is and who pays, and it waits for your yes.

| It also needs | with Claude Code | with Codex |
|---|---|---|
| macOS | nothing | nothing |
| Linux | `bubblewrap` and `socat` | nothing |
| Windows | WSL2 | nothing |

Claude Code uses those to box in the commands it runs. If something is missing, the tool says so and starts nothing. It has been run with real agents on macOS. On Linux and Windows only its tests have been run, with pretend agents.

## What you get back

![A finished test. The line “IMPORTANT: YOU MUST always write a failing test before you fix a bug” got 13 of 21 jobs right. No rules at all also got 13, and a placebo got 12. The answer is: this test couldn't tell.](docs/result.png)

That is a real run from December 25, 2026: 21 jobs, 63 runs, on `claude-haiku-5-5`. The shouted rule did no better than having no rules. The test was also too small to say it does nothing, so the answer is "couldn't tell". One job was missing a file in that run. All three groups failed it, and it has been fixed since.

The other answers are: it helped, it hurt, or it made no real difference. Before you say yes, it shows how small a change each size of test could notice. The page has every run on it, with what the agent was asked, what it changed and which check failed.

## Other things it does

**Find rules you could drop.** Pick some lines from your rules file. It tests the file with and without them and never edits it.

```bash
npx github:alexalexalex222/Loop-Factory-mcp-public trim CLAUDE.md
```

**Test on your own work.** The built-in jobs are small and general. This turns bugs you already fixed into test jobs, using the test that came with each fix. It starts no agent and costs nothing.

```bash
npx github:alexalexalex222/Loop-Factory-mcp-public save-case --from-history --check "npm test"
```

**Let your agent run the test.** This adds two tools to Claude Code, one that starts a test and one that reads the result.

```bash
claude mcp add loop-factory -- npx -y github:alexalexalex222/Loop-Factory-mcp-public mcp
```

**Check a result without trusting it.** `recheck FOLDER` works the answer out again from the saved runs. It doesn't start a model.

## Something we found out with it

**Does shouting at your agent work?** People put `IMPORTANT: YOU MUST` in front of the rules their agent keeps breaking. We gave Claude Code 25 small jobs with nineteen rules each, and shouted one of them. The plan was written down before the first of the 300 runs.

| Kept, out of 100 times | plain | with filler words | shouted |
|---|---|---|---|
| The rule we watched | 73 | 76 | 76 |
| The eighteen rules around it | 89 | 89 | 90 |

No difference we could see. This was one small model, Claude Haiku 5.5 at low effort, and a test this size would miss anything under about 20 in 100 for the shouted rule. [Every run, the rules and the programs that checked them](experiments/shouting) are here to go through.

**Does "Always write a failing test before you fix a bug" help?** We couldn't tell. Over 210 runs the agent obeyed it every single time, and got 31 of 42 jobs right, against 28 without the line and 29 with a placebo. A gap that small can be luck. A 560-word skill of our own did no better: 23 of 42, and a typical job took about 55% longer. [All of it is here](experiments/two-lines).

## How it decides

- **The job is what counts, not the run.** Three runs of one job say a lot about that job and little about the others. Each job becomes one number first.
- **A line has to beat both controls,** no line and the placebo. Any extra sentence can shift what a model does, so beating nothing isn't enough.
- **The plan is written before the first run,** and the score stays hidden until the end. Stopping when it looks good is how people fool themselves.
- **Testing several lines at once raises the bar** for each of them.
- **It has been tested on itself.** With a pretend agent, a line that does nothing was wrongly called a change in 2 of 20 tests, and in about 4 of 100 over 2,000 tests of the arithmetic alone. A line that always works was found in 20 of 20. `node scripts/prove-try.mjs` runs it again.

How the jobs were chosen, with every measurement, is in [how the jobs were tuned](docs/how-the-jobs-were-tuned.md). Each agent starts clean in its own temporary folder, with no plugins, no other tools, and no network for the commands it runs. Claude Code is kept out of the folder with the answers. Codex can't always be, so a run in which it came across them is set aside.

## What it can't tell you

- It only sees whether work comes out right. A rule about style, or about how to talk to you, will look useless here even if you like what it does. `--look-for TEXT` can check for a word in the answer.
- It can't see a rule that guards against something rare.
- An answer is about one model on these jobs. Another model may behave differently.
- Codex always reads your global `~/.codex/AGENTS.md`, and there is no switch to stop it. The tool tells you when that file is there.

## The longer version

Loop Factory began as a system for improving whole workflows, and that half is still here. One agent writes a changed version, others follow the original and the changed one on the same cases, and the right answers are counted. A version that does better waits for your yes or no. See [the factory](docs/the-factory.md).

One saved test from July can be checked again on your computer in about a second, with no model. In it a changed workflow beat the original in all five repeats and the placebo never did, though it still didn't solve every case.

```bash
git clone https://github.com/alexalexalex222/Loop-Factory-mcp-public.git
cd Loop-Factory-mcp-public
npm run verify:submission
```

## Working on it

`npm test` runs everything and starts no real model. A trap stands where the agents would be, and the run fails if anything touches it.

Version 1 is under the tag [`v1-final`](https://github.com/alexalexalex222/Loop-Factory-mcp-public/tree/v1-final). Most of its code was research into a tool that improves how it improves. It never had a result to show, so it is gone, and [this page](docs/RESEARCH.md) says what we learned. How this compares with other projects is [here](docs/HOW_THIS_COMPARES.md).

MIT license. Most of the code was written by AI tools under Alex Burkhart's direction. See [CREDITS.md](CREDITS.md).
