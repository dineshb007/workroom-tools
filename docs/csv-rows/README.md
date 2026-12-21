# Which row do I fix?

[Try the visual example](https://dineshb007.github.io/workroom-tools/csv-rows/) · [Download this folder](https://dineshb007.github.io/workroom-tools/downloads/csv-rows.zip)

Find the order with ID 2. The name of the previous item takes two lines and the next line is empty. With the heading and blank line excluded, the problem order is **line 5**, **imported row 2**, **array index 1**. The quote and the extra field belong to the same order.

## Get a report with the released library

Unzip the pack in a new folder. Open a terminal in the folder containing `orders.csv`. Use Node.js 20 or newer. The install needs internet access once. The examples run locally after that.

```sh
npm install --prefix . --ignore-scripts --no-save --no-audit --no-fund papaparse@5.7.2
node row-report.cjs orders.csv
node check-reports.cjs
```

Expect three returned rows. Look for `InvalidQuotes` and `TooManyFields`, both on data row 2. The last command checks the helper on 144 small files. To try another file, replace `orders.csv` with the path to a **copy** of a small UTF-8 CSV with a header and comma separators. The command reads the file into memory. It never rewrites it.

The helper counts each row as [Papa Parse](https://www.papaparse.com/docs) hands it to the step function. It collects quote and field-count warnings on those rows. Errors confined to a header or discarded line can be absent from the callback. Keep the original diagnostics as well. A malformed quote may join records unexpectedly. Verify the order ID against the original file.

## Compare the experimental change

The helper above works without this step. To check the proposal, use a fresh copy of the pack, install the same version and run these commands with Git in the extracted folder.

```sh
mkdir reference patched
cp node_modules/papaparse/papaparse.js reference/
cp reference/papaparse.js patched/
git apply --no-index --check --directory=patched returned-rows.patch.txt
git apply --no-index --directory=patched returned-rows.patch.txt
node examples.cjs reference/papaparse.js patched/papaparse.js > run-examples.json
node trials.cjs reference/papaparse.js patched/papaparse.js > run-results.json
```

Compare the two reports with [examples.json](examples.json) and [comparison.json](comparison.json). Only the **copy** in `patched/` changes. Remove that copy to discard the patch. The original package and the browser bundle remain untouched.

I used Node 25.1.0 on macOS with the npm release of Papa Parse 5.7.2. The SHA-256 of the original source file was `b38e5af33de644665c8f8771a16cff05fc00c369bf93ef965e8a8c4776104320`.

## What counted as a match

I chose zero-based positions in the **returned data**. That is the meaning I needed for highlighting a row in an import preview. I checked the warning code, its position and how often it appeared. Order between different warnings did not matter. I compared the parsed values separately between the two builds in the same mode.

The 144 cases combine two separators, LF or CRLF, headers on or off, three empty-line policies, three kinds of preceding row and two quote problems. Each has a comment and a blank or whitespace record. Each ran once as a full string and in chunk and step modes with sizes 1, 2, 3, 7, 11 and 17. That gives 1,872 comparisons per build.

| Reader | Matched that definition | Changes to parsed values |
| --- | ---: | ---: |
| Original 5.7.2 | 368 | Baseline |
| Experimental copy | 1,872 | 0 |

All files contain intentional errors. These counts say nothing about the frequency of errors in ordinary CSV files. The original package tests had the same outcome on both source files. Node had 268 passes and 25 pending. Chrome 159 had 272 passes and 8 pending. Pending tests are excluded from the pass counts.

The proposal adjusts quote warnings in the high-level parser. It discards provisional warnings on a partial record that the next chunk will reread. A returned warning about a header or a discarded row has no data index, so its `row` property is omitted. This can affect existing clients. Character offsets, the low-level parser and repeated errors within one completed row are separate concerns. Review the change before considering it for an application.

## Earlier work

- [Reports from 2017](https://github.com/mholt/PapaParse/issues/432) and [2022](https://github.com/mholt/PapaParse/issues/929) describe different row numbers across warning types.
- [sergioperezcheco’s proposal](https://github.com/mholt/PapaParse/pull/1166) counts consumed records, including skipped blanks. [Trunal2005’s proposal](https://github.com/mholt/PapaParse/pull/1169) handles partial records. These answer different questions. The returned-row definition here is a design choice.
- I tried just their two source changes together on the same 5.7.2 base. For `a,b,c\n\n4,"5"5",6,7\n7,8,9` with a header and skipped blank lines, the quote used index 1 and the extra field used index 0. The two proposal heads I read were `dc5404c` and `e163103`. This combination was a local experiment.

By Dinesh Babariya · Creative Dinesh · 21 December 2026. I used Codex to build and run these tests. The patch is an independent proposal. Papa Parse retains its [MIT licence](PAPA-LICENSE.txt). The Workroom examples are MIT licensed.
