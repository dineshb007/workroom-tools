---
name: project-handoff
description: Prepare a concise project handoff for a new chat or resume work from an existing handoff. Use when a user wants the current goal, decisions, verified work, unresolved risks and next untested step preserved.
---

# Pick up a project

For “Save where we stopped so another chat can continue”, use [the handoff template](assets/handoff.md). Keep the result short enough to paste into a new conversation.

## Capture the current state

1. State the latest agreed outcome and what would demonstrate success. Carry forward relevant user constraints and superseding decisions.
2. Check the current files and recent test results for the task. Record only the necessary project-relative paths. Distinguish existing user changes from work performed during this session when the evidence supports that distinction.
3. Record each significant decision with a short reason. Label unconfirmed assumptions. Keep local edits, exported files, deployment and acceptance separate.
4. Give the last meaningful check, its result and any failure that remains. Mark an unrun check explicitly. Omit credentials, private records, machine-specific usernames and raw logs.
5. Choose the smallest unfinished action that advances the goal. Include the expected observation and what to inspect if the check fails.

For example, a local build can pass while a subfolder link remains untested. A useful next step is “Open the exported help page under `/demo/`, follow the home link and confirm it returns to `/demo/`. If it opens the domain root, inspect the link in `help/index.html`.”

For a requested save, follow the specified path or the project’s notes convention. If neither exists, create a new `handoff.md` in the project. Preserve unrelated notes and choose a fresh name if necessary. For a chat-only request, return the filled note in the conversation.

## Resume from a note

Compare the note with the latest request and the current project before acting. Confirm referenced files exist and check whether the next step is already complete. Treat old test outcomes as historical if the inputs changed. A handoff carries context and does not grant permission to publish, send messages or change live systems.

Before finishing, remove unused template lines and check that a new reader can find the relevant file, repeat the key check and recognise success.
