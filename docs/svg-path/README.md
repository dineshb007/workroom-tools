# The sail that moved

[Try the drawing in your browser](https://dineshb007.github.io/workroom-tools/svg-path/) or open the four SVG files next to this note. The drawings have only three filled pieces. Each page measures 130 × 70 mm.

1. **1-original.svg** has two open triangles and a closed hull. A browser fills all three.
2. **2-just-z.svg** closes each triangle with Z. The small sail jumps 40 mm to the right.
3. **3-keep-position.svg** closes both triangles and gives the second one its original starting point.
4. **4-reference.svg** draws each corner from scratch using absolute coordinates.

## Why it moved

The big sail starts at (50, 42) and ends at (10, 42). The small sail starts with `m46 0`. Without Z the next x is 10 + 46 = 56. With Z the next x is 50 + 46 = 96.

The corrected second triangle is `M56 42 l0 -24 l24 24Z`. The capital M fixes the start. The lowercase l keeps the next two lines relative. A global search and replace can get both steps wrong.

## Try the import

Keep all four SVGs next to `boat.scad`. Open that file in OpenSCAD, set `version` to 1, 2, 3 or 4 and render with F6 each time. Look at the gap between the sails. Each extrusion is 1 mm high. Use a copy of your drawing before changing it.

| SVG | Top area, mm² | From x, mm | To x, mm | Width, mm |
| --- | ---: | ---: | ---: | ---: |
| Original | 712.69 | 5 | 85 | 80 |
| Just add Z | 1,500 | 5 | 120 | 115 |
| Keep position | 1,500 | 5 | 85 | 80 |
| Reference | 1,500 | 5 | 85 | 80 |

The big triangle has area 40 × 32 ÷ 2 = 640. The small one has 24 × 24 ÷ 2 = 288. The hull has (80 + 63) × 8 ÷ 2 = 572. Together that makes 1,500 mm². Checking area alone misses the displaced sail.

## Repeat the measurements

On 21 December 2026 I used Node.js 25.1.0 and the **openscad-wasm 0.0.4** npm package. The engine reported `[2025, 7, 18]`. I have not tested desktop builds. Other versions can import open paths differently.

This step is optional. Extract the study to its own folder outside any project, open a terminal there and run the commands below. The first command downloads the test engine from npm. The online path checker itself needs no installation.

```sh
npm install --prefix . --ignore-scripts --no-save --package-lock=false --no-fund --no-audit openscad-wasm@0.0.4
node measure.mjs
```

The script turns each import into a triangle mesh. It measures only the top faces at z = 1 mm, checks the two widths and compares all the triangles of drawings 3 and 4. It ignores triangle order and winding. The full output is in [results.json](results.json). The test uses these four drawings only. Strokes, joins, holes, transforms and machine tolerances deserve separate checks.

The small JavaScript helper is included with the download. In the source repository it lives in [lib/svg-path.mjs](https://github.com/dineshb007/workroom-tools/blob/main/lib/svg-path.mjs). It takes the contents of a single path’s `d` attribute. It never opens or rewrites an SVG file.

## Sources

- [OpenSCAD issue 3430](https://github.com/openscad/openscad/issues/3430) describes a filled path imported as an outline. This is a separate example of what can happen when closing paths by hand.
- The SVG specification explains [how open shapes fill](https://www.w3.org/TR/SVG2/painting.html#FillProperties), [what lowercase m means](https://www.w3.org/TR/SVG2/paths.html#PathDataMovetoCommands) and [where Z puts the current point](https://www.w3.org/TR/SVG2/paths.html#PathDataClosePathCommand).
- [OpenSCAD WebAssembly package](https://www.npmjs.com/package/openscad-wasm/v/0.0.4) is a separate test dependency. It is not bundled here.

Dinesh Babariya · [Creative Dinesh Workroom](https://dineshb007.github.io/workroom-tools/)
