---
name: reasoning-swarm
description: Use when a bug has survived one fix, when two explanations both fit, or when a choice is expensive to undo. Separates what was checked from what was assumed, gets independent reads that don't know your theory, and ends in one change that can be checked. Skip it for routine edits.
---

# Reasoning Swarm

You see a familiar shape, stop reading, and fix the problem you remember instead of the one in front of you. These steps are for that moment.

## 1. Lock the symptom

Write what happens, what should happen, and how to make it happen again. Then make it happen. If you can't, say so, and call every cause below a guess.

## 2. Split what you checked from what you assumed

Keep two lists.

- **Checked:** a file and line you opened, or a command and what it printed.
- **Assumed:** everything else. That includes how you remember the framework behaving, what a comment claims, and what an earlier chat said.

Next to each assumption write the cheapest way to check it. Run the checks that could change the fix. A fix can't rest on an assumption.

## 3. Write two explanations that both fit

For each, name something you would see if it were true and would not see if it were false. Go and look for it. Evidence that fits both explanations counts for neither.

## 4. If it's still open, get reads that don't know your theory

Start two or three helpers that only read, if your host has them. Give each one the symptom and the Checked list. Do not tell them what you suspect. Send each to a different starting place:

- the path from the input to the symptom, one step at a time
- what changed: recent commits, versions, settings
- a similar case that should break and doesn't

Ask each for one explanation, the evidence for it, the evidence against it, and what it didn't look at.

Want more than three? Say how many and why, then wait for a yes. No helpers available? Do the reads yourself, one after another, and write each one down before you compare them. Helpers work under the normal permissions. Never turn permission checks off to save time.

## 5. Look where they disagree

Copies of one model agreeing is not proof. The place they disagree is the next thing to check. Settle it by looking, not by counting votes.

## 6. Make one change

Make the smallest change the evidence supports, then repeat step 1. If the symptom is still there, take the change back out and write down what that ruled out. No second fix without a new fact.

Before you take something out, find out who put it there and why. If it looks deliberate, such as a promotion, a workaround or a rule, show it and ask. Don't delete it.

## When it's a choice, not a bug

Step 1 becomes what has to be true six months from now. The explanations become options. Give each helper one option and ask how it fails, never which one is best.

## Finish with four lines

- the cause or the choice, with the evidence that settled it
- what changed
- how it was checked, and the result
- what is still a guess
