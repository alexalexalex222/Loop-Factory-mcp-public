# Operator approval restart invariant

One operator approval produces exactly one installed version and exactly one matching adoption record, including when the process stops between the install and the saved review and a fresh engine starts on the same disk state.

## Interruption

Use a real filesystem store in a temporary directory. Create a pending custom-loop review and write an operator approval bound to that review into the run inbox. In a child process, open that store with a real engine and drain the inbox through `operator.applyInboxDecisions`. Replace only the run-state save call with a process exit, after the real handler has written the custom-loop version to disk and before the approved review is persisted. Observe the expected exit and check from a new store that version 1 is present, the review is still pending, and the original inbox remains.

## Pass condition

A fresh engine opens the same store and drains the original inbox successfully. The custom loop is still at version 1 with the approved bytes and hash, and its version history is empty. The persisted review is approved and points to that loop ID, version and hash. The run has exactly one `loop_adopted` event for the review, matching the installed loop and version. Another drain finds no inbox and leaves the saved loop and review state intact.

## Trust boundary

The evaluator, held-out cases and approval authority stay outside anything a candidate can write. The test uses a fixed candidate loop and a test-controlled operator approval. It changes only the timing of the run-state save and uses the real review binding, approval handler, loop writer and disk reads. There are no model calls.
