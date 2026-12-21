# When valid JSON changes your data

Dinesh Babariya · Technical note 01 · 21 December 2026

JavaScript’s usual round trip through `JSON.parse` and `JSON.stringify` changes the integer in `{"id":9007199254740993}` to 9007199254740992. That is a problem if the field is an identifier. In contrast, rewriting 1.20e+2 as 120 changes its spelling but preserves the value. We count both as token changes and distinguish their impact.

## Reproduce

Run `node tests/benchmark.mjs` from the project root. [The fixtures and scoring code](../tests/benchmark.mjs) require no API request, credentials or package installation. The original run used Node 25.1.0. Run `node build.mjs` to produce a browser report at `dist/json-study/index.html` and a machine-readable `dist/fixtures.json`.

The 28 hand-written inputs cover wrapped replies, escapes, missing delimiters, conflicting names, citations, exponents and other edge cases. Fourteen have one intended target. Fourteen should be withheld. A successful output is compared with the target after whitespace outside strings is stripped. Keys stay in input order. The check is deliberately stricter than JSON semantic equivalence.

| Method | Exact | Changed | Missed | Correctly withheld | Unwanted output |
| --- | ---: | ---: | ---: | ---: | ---: |
| Native parse and serialise | 4 | 2 | 8 | 11 | 3 |
| Remove an outer JSON fence then parse and serialise | 6 | 2 | 6 | 11 | 3 |
| Workroom extractor | 11 | 0 | 3 | 13 | 1 |

## How to interpret the numbers

Workroom requires a standalone object or array, validates syntax, checks duplicate property names and formats the original number tokens. It withholds inline results and two otherwise useful answers with bracketed citations. It accepts an example on its own line even if the prose disclaims it. Never use the output as proof of intent, factual accuracy or schema compliance.

The standalone-line rule followed a failure on a sentence containing [1]. We used these same fixtures to improve the implementation. This makes them a regression suite. They do not predict performance on real model traffic. The native parser also accepts legal scalars, which fall outside our object-or-array contract. A next evaluation should use a held-out sample, independent labelling and a separate downstream schema check.

Specify string IDs in the source schema and keep them as strings in the consuming app. Preserving the original numeric text cannot prevent a later consumer from rounding it.

References include [RFC 8259 §4](https://www.rfc-editor.org/rfc/rfc8259#section-4) for duplicate names, [§6](https://www.rfc-editor.org/rfc/rfc8259#section-6) for interoperability of numbers and the [extractor implementation](../lib/json.mjs).
