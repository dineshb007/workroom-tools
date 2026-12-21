# Workroom

**114 free tools for people who have a job to finish.** Fix drifting subtitles, match payments, find a broken CSV line or test a local model. The browser tools work without sign-in, API keys or uploads.

[Open Workroom](https://dineshb007.github.io/workroom-tools/) · [Offline ZIP](https://dineshb007.github.io/workroom-tools/downloads/workroom-offline.zip) · [118 agent skills](https://dineshb007.github.io/workroom-tools/skills/) · [Share a problem](https://dineshb007.github.io/workroom-tools/problems/)

[Read the 60-page Workroom Fieldbook](https://dineshb007.github.io/workroom-tools/workroom-fieldbook.pdf). Each of the 114 tools has three short steps, a worked example and a check before you use the answer. Print a page for your desk or scan its QR code to open the tool. The PDF is also in the offline ZIP.

## Start with one real question

| What are you trying to do? | Try this |
| --- | --- |
| Why does the same animation feel different at 10 and 30 fps? | [Play Pixel Zeus Universe frame by frame](https://dineshb007.github.io/workroom-tools/pixel-animation/) |
| Why does an English room number move in Arabic subtitles? | [Compare the same line in three formats](https://dineshb007.github.io/workroom-tools/caption-order/) |
| My subtitles jump out of sync after a cut. | [Move the affected lines](https://dineshb007.github.io/workroom-tools/subtitle-sync/?example=section#after) |
| My subtitles start one second early. By the end it’s three. | [Correct gradual drift with two lines](https://dineshb007.github.io/workroom-tools/subtitle-sync/) |
| I have 14 booklet pages. Where do the blanks go? | [Turn the pages and save a numbered fold test](https://dineshb007.github.io/workroom-tools/library/booklet-page-pairs/) |
| I want to try a local AI model without code. | [Check a fictional booking reference in your first chat](https://dineshb007.github.io/workroom-tools/first-chat/) |
| I’m new to AI. How does a sentence become tokens? | [Play through five steps](https://dineshb007.github.io/workroom-tools/learn/) |
| My local AI gave a valid reply. Did it choose the right team? | [Run the same 12 requests in two orders](https://dineshb007.github.io/workroom-tools/local-lab/) |
| My model says 8K. Why does my chat only have 2K? | [Compare the loaded context with your plan](https://dineshb007.github.io/workroom-tools/first-chat/#context) |
| Two warnings on the same order. Which row do I fix? | [Try three reading modes](https://dineshb007.github.io/workroom-tools/csv-rows/) · [Download the local helper](https://dineshb007.github.io/workroom-tools/downloads/csv-rows.zip) |
| Which CSV line is broken after a quoted line break? | [Find the line and data row](https://dineshb007.github.io/workroom-tools/csv-locator/) |
| My sheet has two invoices and only one payment. | [Review matches and exceptions](https://dineshb007.github.io/workroom-tools/library/payment-match/) |

[Research notes and sources](https://dineshb007.github.io/workroom-tools/research/) · [Cloud templates](https://dineshb007.github.io/workroom-tools/downloads/templates.zip) · [Download checksums](https://dineshb007.github.io/workroom-tools/downloads/SHA256SUMS.txt)

![Workroom with a searchable tool directory and links to experiments and skills](docs/workroom.png)

## Check the browser and the local script against each other

Open the [print example](https://dineshb007.github.io/workroom-tools/print-size/#check). A photo fits a 6 × 4 inch print at 300 PPI. With bleed, it needs 75 more pixels on each axis. Choose **Try in a new tab** to see the numbers and keep your own work open.

Download [print-size.zip](https://dineshb007.github.io/workroom-tools/downloads/print-size.zip), unzip it and open the folder containing `SKILL.md` in Terminal or Command Prompt. With Node.js 20 or newer, run

```sh
node scripts/run.mjs --stdin < assets/check.json
```

In PowerShell, use `cmd /c "node scripts/run.mjs --stdin < assets/check.json"`. Look for **282.353 PPI · below target** and a required size of 1,875 × 1,275 pixels. No AI service or extra package is needed.

Each of the [12 file and team tools](#the-12-file-and-team-tools) includes a second example in its skill ZIP. The command stays the same. Try the [midnight meeting](https://dineshb007.github.io/workroom-tools/meeting-overlap/#check), the [redirect loop](https://dineshb007.github.io/workroom-tools/redirect-map/#check) or the [hotel checkout](https://dineshb007.github.io/workroom-tools/booking-overlap/#check).

## Check a booklet before you print

In the [booklet planner](https://dineshb007.github.io/workroom-tools/library/booklet-page-pairs/), run the 14-page example. Choose the arrows under the orange covers to turn the pages. The two blanks go just before page 14, so the back cover stays on the outside. For a book that opens from the other side, select **Right** and get the result again.

Download the A4 or US Letter test PDF. It contains page numbers and fold lines only. Print the first two sides on a single sheet. The layout already pairs the pages, so leave [Acrobat’s Booklet setting](https://helpx.adobe.com/acrobat/desktop/print-documents/booklets-posters-banners/print-booklets.html) off. Check both arrows are upright before printing the rest. This is a two-page-per-side folding test for one nested booklet.

Run `node tests/booklet.cjs` after packaging with Chrome and Playwright Core. It checks both spine directions, both blank positions and PDF downloads, including a 200-page example.

## Try it in a minute

For the complete collection, extract the offline ZIP and open **Workroom/index.html**. The ZIP includes all 114 tools, an interactive AI guide, research notes and skill downloads. Internet is needed for external links, live issue listings and initial model downloads.

Developers can clone the repository or extract its source ZIP. Use Node.js 20 or later. These commands need no npm packages.

```sh
node build.mjs
node cli.mjs booking-overlap --sample
node cli.mjs context-budget --sample
```

Open **dist/index.html** for the smaller 12-tool edition. Choose **Run example** inside a tool. All 114 tools are available in the command line with `node cli.mjs --help`.

For the complete release, run `python3 package.py` with Python 3.10+ and Node.js 20+. It builds `ship/pages/`, `ship/offline/Workroom/` and `ship/skills/`. Only put generated files in `ship/`. Rebuilding replaces that directory. The source is the input. No build step requires a hosted service.

**Copy tool link** gives you the public page address. It leaves out your files, answers and URL parameters. You can use it in the offline edition too.

To build the individual link previews, use Chrome and Playwright Core as in the browser tests below. Set `WORKROOM_CARDS=1` when running `python3 package.py`. This draws a 1200 × 630 PNG for each public page from the built-in examples. The ordinary build uses one directory image and needs no browser. Both builds keep the preview images out of the offline edition.

The calendar example compares two channels for one property. One pair shares a night, the other is a same-day turnover.

| Review | First file | Second file | From | Checkout | Nights |
| --- | --- | --- | --- | --- | ---: |
| Overlap | A1 | B1 | 7 Jan 2027 | 8 Jan 2027 | 1 |
| Turnover | A2 | B2 | 15 Jan 2027 | 15 Jan 2027 | 0 |

Date equality can also mean a mirrored event. Check both systems before taking action. There is no live sync or automatic cancellation.

## The 12 file and team tools

| Command | Input | Primary export |
| --- | --- | --- |
| `booking-overlap` | Two all-day .ics files for one unit | Overlaps, turnovers and date mismatches |
| `subtitle-sync` | SRT alone, with a cue range or with one or two timing pairs | Overlap report or retimed UTF-8 SRT |
| `sku-audit` | Comma-delimited product table | CSV of suspect lines |
| `redirect-map` | A from,to CSV of root-relative paths | CSV with chains, conflicts, loops and endpoints |
| `json-extract` | One standalone object or array in a reply | JSON preserving original numeric tokens |
| `shift-handover` | Team, priority, action and time | Printable handover or text |
| `meeting-overlap` | 2–8 city windows, date and duration | Candidate starts in UTC and local time |
| `print-size` | Pixel count, trim size, bleed and PPI | Dimension report |
| `utm-builder` | One destination and a list of placements | Tagged links |
| `scope-change` | Additional hours, rate and timing | Change request draft |
| `csv-locator` | A CSV with or without a header | Faults by physical line, field and record |
| `headerless-csv` | First record through last, plus column names | Named JSON with leading zeros preserved |

The other 102 tools cover web and AI, office work, hospitality, clinic administration, field service, architecture, engineering, design, photography, audio and video. [See the full list](https://dineshb007.github.io/workroom-tools/#directory).

## How much context is loaded?

[Ollama users asked how to spot a different context size](https://github.com/ollama/ollama/issues/18229). On Ollama 0.20.3, SmolLM2 135M Q4_K_M reported 8,192 tokens in `/api/show`. Loading the same model with `num_ctx` set to 2,048 and 4,096 twice each gave exactly those values in both [the running model list](https://docs.ollama.com/api/ps) and `ollama ps`. No text generation was needed.

To check your own **running** model, replace the tag and planned total in `python3 skills/check-local-ai/scripts/check.py --model smollm2:135m-instruct-q4_K_M --context 3072`. Count the prompt, instructions, history, files and reply together. The command makes one read-only request to the local server. It cannot tell which setting won or prove a past message was dropped.

## Did the booking move?

[Try a moved booking](https://dineshb007.github.io/workroom-tools/booking-overlap/?example=moved). One calendar says 2–5 January. The other says 8–11 January. The dates share no nights, but the event ID is identical. Check the original reservation before you make those dates available.

[Hosts report seeing mirrored calendar blocks](https://www.reddit.com/r/airbnb_hosts/comments/1krbix4/calendar_syncing_between_airbnb_and_vrbo_goes/). A channel may assign a new ID, so this check cannot catch every copy. It compares exact [event IDs](https://www.rfc-editor.org/rfc/rfc5545.html#section-3.8.4.7) on active, all-day stays. For matching IDs the CSV adds a **Calendar check** column with both date ranges and any valid [revision numbers](https://www.rfc-editor.org/rfc/rfc5545.html#section-3.8.7.4). It leaves out the IDs and guest names, keeps genuine overlaps and never picks a winning calendar. For separate dates the shared period is empty and shared nights are zero.

### What if a guest cancelled?

[Compare the two sample files](https://dineshb007.github.io/workroom-tools/booking-overlap/?example=cancelled). File A has an active stay from 12 to 15 March. File B marks the same ID cancelled. The nights no longer overlap, but the files disagree. The report puts that check first. Confirm the original booking before releasing the room.

A missing row is ambiguous. Some channels remove cancelled stays or assign different IDs. A blocked night can also mean preparation time. [How Airbnb describes calendar blocks](https://www.airbnb.com/help/article/99).

The [booking skill](https://dineshb007.github.io/workroom-tools/downloads/booking-overlap.zip) includes a fictional pair in `assets/cancellation.json`. From the extracted skill folder run `node scripts/run.mjs --stdin < assets/cancellation.json`. Expect one status check, zero overlaps and zero turnovers. From the source repository run `node --test tests/core.test.mjs` to check 512 combinations of dates, statuses and event IDs.

## Match a CSV warning to an imported order

A hotel key is on file line 5 and imported row 2. The [interactive example](https://dineshb007.github.io/workroom-tools/csv-rows/) shows what happens when you remove an empty line or wrap the item above it. The [local helper](docs/csv-rows/) counts the rows that Papa Parse 5.7.2 returns. It works with the released library. The optional patch is a separate experiment with 144 deliberately malformed files.

## Test an Arabic caption

Watch the label B-204 and the full stop. The [12-second comparison](https://dineshb007.github.io/workroom-tools/caption-order/) plays the same words as plain text, with a starting direction mark and inside a pair of marks. Use one sample line in your own editor. Keep the original file.

[Download the files and rendered frames](https://dineshb007.github.io/workroom-tools/downloads/caption-order.zip) · [Repeat the test](docs/caption-order/) · [Try the bilingual studio demo](https://pixelzeus.com/branding-and-film/#night-desk)

## Move captions after an edit

[Watch Last Ferry](https://dineshb007.github.io/workroom-tools/last-ferry/) or [get the offline exercise](https://dineshb007.github.io/workroom-tools/downloads/last-ferry.zip). Choose “Look at the lights.” Play the original, then play the fix. The lamp flashes at 24 seconds. Can you make the words arrive with it? The bell is a timing signal. There is no speech. [Film source and test notes](docs/last-ferry/).

[Try the ferry scene](https://dineshb007.github.io/workroom-tools/subtitle-sync/?example=section#after). Two lines come in too early. Move cues 3 and 4 two seconds later. Their starts change from 22 and 28 seconds to 24 and 30. The other three stay put.

1. Load a copy of your SRT. Choose **Selected cues**.
2. Highlight the affected dialogue and choose **Use highlighted text**. You can also type the first and last positions, counting from 1 in file order. The printed numbers can repeat. Leave the last box blank to move everything from the first position onwards.
3. Compare a line with the audio. Choose **Earlier** or **Later** and enter the difference in seconds. For half a second, enter `0.5`.
4. Choose **Move selected cues**. Check both sides of the edit and save the new SRT separately. If a shifted cue runs into a neighbour, the tool stops and names the pair.

For a local script, use signed milliseconds. Always write to a new file.

```sh
node cli.mjs subtitle-sync --section input.srt 3 4 2000 > later.srt
node cli.mjs subtitle-sync --section input.srt 3 end -750 > earlier.srt
```

In the [downloadable skill](https://dineshb007.github.io/workroom-tools/downloads/subtitle-sync.zip), run `node scripts/run.mjs --stdin < assets/section.json` from its folder. The full subtitle file is in `text`. The timing table contains only changed cues.

Inspired by [a viewer asking how to fix just part of a subtitle file](https://www.reddit.com/r/PleX/comments/1nu9270/sync_part_of_the_subtitles_only/). This works on an editable SRT. It does not listen to the video or change playback in Plex.

## Spot a subtitle overlap

[Move a timing marker](https://dineshb007.github.io/workroom-tools/srt-precision/) to see why a caption can start a millisecond early. The [proposed change](docs/aegisub-448.patch.txt) joined all 200 synthetic pairs in the isolated test. It has not been tested in the full editor. With Python 3.10+, Git and a C++17 compiler, run `python3 tests/aegisub.py /path/to/Aegisub` against [the tested Aegisub revision](https://github.com/TypesettingTools/Aegisub/tree/c88144644c3d9f3aaa2a396f7fe5d5f832c6bf44). The test only patches temporary copies.

[Try a 3 ms overlap](https://dineshb007.github.io/workroom-tools/subtitle-sync/?example=overlap). One cue ends at `00:00:02,003`. The next starts at `00:00:02,000`. The orange strip shows the three milliseconds they share. Cues that meet exactly have zero overlap.

Choose **Check overlaps** to leave the original file alone. The CSV uses positions in the file and contains no dialogue. The checker counts every pair and lists the first 10,000. When you retime, it checks the new times too. A [reported timing issue](https://github.com/TypesettingTools/Aegisub/issues/448) prompted this check. [Two voices can also overlap on purpose](https://www.reddit.com/r/premiere/comments/1nfp8ok/overlapping_speech_in_an_srt_file/), so listen before you change anything.

## Use your own files

Use new output filenames. Your shell can truncate a file if you redirect the command to the same input path.

```sh
node cli.mjs booking-overlap examples/channel-a.ics examples/channel-b.ics
node cli.mjs subtitle-sync examples/sample.srt 00:00:10 00:00:11 00:10:10 00:10:13
node cli.mjs subtitle-sync --check examples/sample.srt
node cli.mjs sku-audit examples/catalogue.csv
node cli.mjs redirect-map examples/redirects.csv
node cli.mjs json-extract examples/reply.txt
node cli.mjs meeting-overlap --input-example | node cli.mjs meeting-overlap --stdin
```

Every tool accepts `--sample`, `--input-example` and `--stdin`. To customise the parameters, save the output of `--input-example` as JSON, edit it, then pipe it to `--stdin`. Use the field names, units and data types from the example. Output goes to stdout, status goes to stderr and invalid input returns a non-zero exit code.

## Inspect the evidence

[The sail that moved](https://dineshb007.github.io/workroom-tools/svg-path/) shows why a harmless-looking SVG edit can move the next shape. Compare the outlines and try your own path. [Four small files and a repeatable OpenSCAD test](docs/svg-path/) show how two imports can have the same area and different widths.

[Two votes for the wrong team](https://dineshb007.github.io/workroom-tools/team-order/) compares 512 replies from two small local models. Change the question, inspect the original answers and try the simple guest form. [Repeat the test](templates/local-lab.md) on your own computer.

[Pixel Zeus Universe](https://dineshb007.github.io/workroom-tools/pixel-animation/) plays the same story at 10 and 30 frames a second. Choose **The strike**, step back to 4.100 seconds and advance once at each rate. The light bulb starts growing at 4.115. The first frame after that cue lands at 4.200 or about 4.133 seconds, depending on the rate. This is a calculation from the animation clock. Screen refresh and performance can change the timing you actually see.

The [example code](site/motion/) is included in the source download. Use the player offline to try it with a class or a design team. The MIT licence covers the code. The Pixel Zeus name, logo and illustrations are shown for this demonstration and remain separate from the code licence.

- [Original use cases](docs/problems.md) links to the first ten public discussions. [Research](https://dineshb007.github.io/workroom-tools/research/) includes further sources and eight reading suggestions. Example inputs are fictional.
- [A triangular solver benchmark](docs/triangle/) includes code, two runs and limits. The [interactive example](https://dineshb007.github.io/workroom-tools/matrix-notes/) shows what a nonzero entry changes.
- [The hotel routing experiment](docs/hotel-test.json) shows all 24 answers, including errors. [Run it again](skills/check-local-ai/).
- [Two CSV problems](https://dineshb007.github.io/workroom-tools/csv-notes/) separates file line numbers from record numbers and shows how to keep the first row when a file has no headings.
- [Agent skills](skills/) explains the standalone folders, scripts and examples.
- [Field report (PDF)](docs/field-report.pdf) covers 441 booking comparisons and 28 synthetic replies. Run `node tests/intervals.mjs` for the booking results.
- [When valid JSON changes your data](docs/json-study.md) records the experiment and failures. Reproduce it with `npm run benchmark`.
- `npm test` runs the processing and CLI tests. The optional browser smoke suite uses Chrome and Playwright Core. In a development copy, run `npm install --no-save --package-lock=false playwright-core@1.56.1`, build, then run `node tests/browser.cjs`.
- After packaging, `python3 tests/release.py` checks both editions and each skill archive. Run `node tests/hub.cjs` with Chrome and Playwright Core to check all browser examples, the interactive guide and both problem routes with simulated issue responses.
- `node build.mjs --web` emits a static directory under `web/`. Change the canonical site, author metadata and links for another deployment. The default build uses explicit index filenames for offline use.

## Boundaries

Files stay in the page’s memory while you work. Downloads, print jobs, clipboard copies, browser extensions and browser session recovery are outside the tool’s control. Use fictional or redacted data on shared devices. The browser limits files to 2 MiB. The CLI expects small trusted local inputs. It has a 4 MiB check after reading. Neither interface is a public upload server.

Calendar checks exclude cancelled and transparent events from occupied nights. Only an explicit [cancelled status](https://www.rfc-editor.org/rfc/rfc5545.html#section-3.8.1.11) with a matching active ID flags a cancellation. Use two complete all-day snapshots. Timed stays, recurring stays and scheduling messages such as invitations and cancellation emails need separate review. Subtitle correction is linear. The SKU and redirect checks expect headers and commas. Use the locator or headerless mapper for other formats. Formula-like cells receive a leading apostrophe on CSV export. Import identifiers as text. Redirect targets require independent verification. JSON is syntax-checked only. Always review output before committing a change.

[Discuss a project privately](https://dineshb007.github.io/workroom-tools/problems/?type=project#share) · [Contributions](CONTRIBUTING.md) · [MIT licence](LICENSE) · Built by [Dinesh Babariya, Creative Dinesh](https://creativedinesh.com/) in Dubai.
