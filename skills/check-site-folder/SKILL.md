---
name: check-site-folder
description: Check a local static website export for missing links, assets, section anchors and case mismatches. Use before publishing at the domain root or under a project path such as /demo/.
---

# Check a site folder

For “Will my static export work under /demo/?” identify the folder that will be uploaded and the intended URL path. Use the built output. A source repository can include files that never reach the site.

## Run the local check

Run Python 3 from this skill folder. The included two-page example should return two pages, no excluded links and an empty problems list.

```sh
python3 scripts/check.py assets/site --base /demo/
```

Substitute the actual output folder for the sample. Keep both slashes on a project path and use `/` for the domain root.

```sh
python3 scripts/check.py "/project/dist" --base /demo/
```

Use a regular folder with UTF-8 HTML, up to 20,000 files and 32 MB of HTML. The scan skips hidden files and folders, symbolic links and `node_modules`.

## Interpret the result

Read the JSON even when the command exits with code 1. Each problem lists the source file, line, issue and target. Line zero marks a folder or document issue. If the command returns only an error, resolve the input problem before reporting coverage.

1. Check the top-level `index.html` and the project path first. A root link such as `/images/logo.svg` falls outside `/demo/`. Confirm whether the shared asset intentionally lives there.
2. Match target names with exact capitalisation. Check that a directory link has an index page and that a section link matches an actual HTML ID or named anchor.
3. For repeated failures, inspect the shared template or base URL before suggesting individual edits. If fixes were requested, rebuild as appropriate and rerun the same check.

Return the folder, base path, page count, excluded link count and remaining problems with source lines. The scan reads HTML `href`, `src` and `poster` references. External destinations, CSS image references, `srcset`, scripted navigation, layout and live hosting still need separate checks. A clean scan applies only to the inspected files.
