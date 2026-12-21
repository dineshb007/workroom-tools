# Workroom

**Ten tools for the jobs between projects.** Compare booking exports, repair subtitle timing, audit catalogue files and inspect AI JSON in a browser or terminal. No account, API key, remote processing or npm install is required for the core tools.

![The Workroom directory with booking, subtitle, SKU and redirect tools](docs/workroom.png)

## Try it in a minute

Download the repository ZIP and extract it, or clone it. From the project folder run these commands with Node.js 20 or newer.

```sh
node build.mjs
node cli.mjs booking-overlap --sample
```

Open **dist/index.html** directly in your browser. Choose **Run example** inside any tool. Everything needed for processing sits in that folder. External references and contact links open only when you choose them.

The calendar example compares two channels for one property. One pair shares a night, the other is a same-day turnover.

| Review | First file | Second file | From | Checkout | Nights |
| --- | --- | --- | --- | --- | ---: |
| Overlap | A1 | B1 | 7 Jan 2027 | 8 Jan 2027 | 1 |
| Turnover | A2 | B2 | 15 Jan 2027 | 15 Jan 2027 | 0 |

Date equality can also mean a mirrored event. Check both systems before taking action. There is no live sync or automatic cancellation.

## Pick a tool

| Command | Input | Primary export |
| --- | --- | --- |
| `booking-overlap` | Two all-day .ics files for one unit | Overlap and turnover CSV |
| `subtitle-sync` | SRT and one or two timing pairs | Retimed UTF-8 SRT |
| `sku-audit` | Comma-delimited product table | CSV of suspect lines |
| `redirect-map` | A from,to CSV of root-relative paths | CSV with chains, conflicts, loops and endpoints |
| `json-extract` | One standalone object or array in a reply | JSON preserving original numeric tokens |
| `shift-handover` | Team, priority, action and time | Printable handover or text |
| `meeting-overlap` | 2–8 city windows, date and duration | Candidate starts in UTC and local time |
| `print-size` | Pixel count, trim size, bleed and PPI | Dimension report |
| `utm-builder` | One destination and a list of placements | Tagged links |
| `scope-change` | Additional hours, rate and timing | Change request draft |

## Use your own files

Use new output filenames. Your shell can truncate a file if you redirect the command to the same input path.

```sh
node cli.mjs booking-overlap examples/channel-a.ics examples/channel-b.ics
node cli.mjs subtitle-sync examples/sample.srt 00:00:10 00:00:11 00:10:10 00:10:13
node cli.mjs sku-audit examples/catalogue.csv
node cli.mjs redirect-map examples/redirects.csv
node cli.mjs json-extract examples/reply.txt
node cli.mjs meeting-overlap --input-example | node cli.mjs meeting-overlap --stdin
```

Every tool accepts `--sample`, `--input-example` and `--stdin`. To customise the parameters, save the output of `--input-example` as JSON, edit it, then pipe it to `--stdin`. Keep form values as strings. Output goes to stdout, status goes to stderr and invalid input returns a non-zero exit code.

## Inspect the evidence

- [Why these tools](docs/problems.md) links to the public discussions behind each use case. Examples are fictional.
- [Field report (PDF)](docs/field-report.pdf) covers 441 booking comparisons and 28 synthetic replies. Run `node tests/intervals.mjs` for the booking results.
- [When valid JSON changes your data](docs/json-study.md) records the experiment and failures. Reproduce it with `npm run benchmark`.
- `npm test` runs the processing and CLI tests. The optional browser smoke suite uses Chrome and Playwright Core. In a development copy, run `npm install --no-save --package-lock=false playwright-core@1.56.1`, build, then run `node tests/browser.cjs`.
- `node build.mjs --web` emits a static directory under `web/`. Change the canonical site, author metadata and links for another deployment. The default build uses explicit index filenames for offline use.

## Boundaries

Files stay in the page’s memory while you work. Downloads, print jobs, clipboard copies, browser extensions and browser session recovery are outside the tool’s control. Use fictional or redacted data on shared devices. The browser limits files to 2 MiB. The CLI expects small trusted local inputs. It has a 4 MiB check after reading. Neither interface is a public upload server.

Calendar checks skip cancelled and transparent events and reject timed or repeating stays. Subtitle correction is linear. CSVs need a header and comma separators. Formula-like cells receive a leading apostrophe on CSV export. Import identifiers as text. Redirect targets require independent verification. JSON is syntax-checked only. Always review output before committing a change.

[Contributions](CONTRIBUTING.md) · [MIT licence](LICENSE) · Built by [Dinesh Babariya, Creative Dinesh](https://creativedinesh.com/) in Dubai.
