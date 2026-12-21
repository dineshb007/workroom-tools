# Last Ferry

[Play the film](https://dineshb007.github.io/workroom-tools/last-ferry/) · [Download the small exercise](https://dineshb007.github.io/workroom-tools/downloads/last-ferry.zip) · [Open the SRT editor](https://dineshb007.github.io/workroom-tools/subtitle-sync/?example=section)

Watch the bow lamp. Every time it lights up, you should see a new line. A short bell marks the same instant. There is no spoken dialogue.

| Cue | Line | Original | With the lamp |
| --- | --- | --- | --- |
| 1 | Last ferry tonight. | 4 s | 4 s |
| 2 | Two tickets, please. | 9 s | 9 s |
| 3 | Look at the lights. | 22 s | 24 s |
| 4 | Almost home. | 28 s | 30 s |
| 5 | Good night. | 41 s | 41 s |

## Try your own copy

Unzip the exercise and open index.html. Try both play buttons. Make a copy of 01-before.srt, then move just the middle pair two seconds later. Keep the words and two-second durations. Choose **Check my SRT** to see the first difference from the target. The checker reads this five-line exercise on your device. It does not analyse arbitrary video.

To use the command line from the Workroom repository root, put the unzipped Last-Ferry folder there. Use Node.js 20 or later.

```sh
node cli.mjs subtitle-sync --section Last-Ferry/01-before.srt 3 4 2000 > my-edit.srt
```

The result should match 02-after.srt. Use a separate output file. In a video editor, set the start of the clip to zero and import one subtitle file at a time.

## What this tests

This sample demonstrates a fixed jump between two edits. A single shift would move three correct lines. Aligning the first and last lines would also miss the middle jump. Check your own audio before applying a fixed adjustment. Different frame rates, cuts and gradual drift can each change which method works.

## Reproduce the example

From the repository root, run `python3 package.py`. The regular build needs neither an encoder nor a network connection. It bundles the film here and generates both SRTs from the same input and timing function as the tool. The standalone exercise links to the online editor. In the full offline collection, the practice page opens the local editor.

`python3 tests/release.py` checks the downloads against the actual skill input and command-line output. For an optional media check, set FFMPEG to your FFmpeg executable or put it on your path and run `python3 docs/last-ferry/verify.py`. It measures the first audible sample of each chime above −46 dB and compares lamp brightness in four frames around each cue. It checks the film, not delays from a screen, player or headphones.

## Redraw the harbour

The 480 × 270 canvas draws the harbour, boat, reflections and lights at 12 frames per second. The five tones are synthesised. No stock footage, voices or online services are required. The larger edit copy repeats each picture twice for a 24 fps track.

If you want to render a fresh copy, use Chrome, Node.js, playwright-core and FFmpeg. Run the regular build first. The following command needs a new output directory. It uses Apple's H.264 encoder by default. On other systems, set VIDEO_CODEC to an available H.264 encoder such as libx264.

```sh
node docs/last-ferry/render.cjs ferry-render ship/skills/subtitle-sync
python3 docs/last-ferry/verify.py ferry-render/last-ferry.mp4
```

Open ferry-render/index.html to compare the results. Encoded bytes vary across video encoders. The five cue times should agree.

Created by Pixel Zeus and Creative Dinesh. Free to use for teaching, practice and software tests.
