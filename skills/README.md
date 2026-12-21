# Skills for one job at a time

[Find a skill](https://dineshb007.github.io/workroom-tools/skills/) · [Download all 118](https://dineshb007.github.io/workroom-tools/downloads/workroom-skills.zip)

A skill includes instructions for your assistant. If there is a script, read it before you run it. Try the fictional example first. Keep client files and credentials out of prompts.

## Four standalone workflows

- [Check local AI](check-local-ai/) checks for an installed Ollama or LM Studio server. The optional Ollama test asks 12 questions twice.
- [Compare cloud bills](compare-cloud-bills/) separates price movements and flags duplicate services.
- [Check a website folder](check-site-folder/) looks for broken assets and links under a chosen path.
- [Pick up a project](project-handoff/) keeps a brief record of decisions, changes and the next untested step.

## 114 individual tool skills

The [generator](../library/skills.mjs) builds each skill from its own form, working calculation, example and limits. The [tool library](../library/) and [file processors](../lib/) are the shared source, so the website and skill use the same method. Run `python3 package.py` from the repository root to build the folders under `ship/skills/`. Each folder works on its own.

For example, [download payment-match](https://dineshb007.github.io/workroom-tools/downloads/payment-match.zip). Extract it and run the following commands in that folder using Node.js 20 or later.

```sh
node scripts/run.mjs --sample
node scripts/run.mjs --stdin < assets/example.json
```

Both should show one exact pair for AED 150.00 and three references needing review. To try your own example, work on a copy of the input file.

## Add one to a project

Copy the chosen folder, including its `SKILL.md`, into `.agents/skills/` for [Codex](https://learn.chatgpt.com/docs/build-skills) or `.claude/skills/` for [Claude Code](https://code.claude.com/docs/en/skills). Restart the session if needed. For the Claude app, [upload an individual ZIP](https://support.claude.com/en/articles/12512180-use-skills-in-claude) if your account offers the feature. Use the full collection ZIP as a library to extract from.

Check the script's output against the included example. If an assistant cannot run scripts, open the matching browser tool. Some assistants have separate charges and data policies. Workroom does not require a subscription.
