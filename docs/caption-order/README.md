# Which side is B-204 on?

An Arabic caption starts with an English room number. I wanted B-204 on the right and the full stop on the left. The text is fictional.

[Try your own line](https://dineshb007.github.io/workroom-tools/caption-order/) · [Download the four samples and test files](https://dineshb007.github.io/workroom-tools/downloads/caption-order.zip)

## Try it in 12 seconds

1. Unzip the download. Open a video at least 12 seconds long. Keep a copy of the original subtitles.
2. Choose **one** file from the samples folder. Pick room-label.srt, room-label.vtt or room-label.ass to suit your player. Choose UTF-8 if asked.
3. Check the number and full stop at 1, 5 and 9 seconds. Compare the final export as well as the editor. Some editors strip invisible marks.

Each cue lasts four seconds. The first keeps the original characters. The second adds a right-to-left mark (U+200F) before the line. The third puts a right-to-left isolate (U+2067) before the line and a closing mark (U+2069) after it. The letters and digits are never reversed.

## What I saw

The table records which side held the room label. The dot was at the opposite end. I captured the results on a Mac with 1280 × 720 frames and requested Arial throughout.

| Time | Version | Chrome 159.0.8154.113 · WebVTT | LibVLC 3.0.24 · SRT | libass 0.17.5 · ASS |
| --- | --- | --- | --- | --- |
| 0–4 s | Plain | Left | Left | Left |
| 4–8 s | Start mark | Right | Left | Left |
| 8–12 s | Paired marks | Right | Right | Right |

These are three player and format combinations. The test cannot attribute a difference to just one of them. The LibVLC result comes from the playback library, with a local UTF-8 subtitle track and video callbacks. A desktop app, streaming service or TV can use different settings. Confirm with your own export before changing any captions.

| One starting mark in Chrome | One starting mark in LibVLC | One starting mark in libass |
| --- | --- | --- |
| ![Room number at right, dot at left](frames/web2.png) | ![Room number at left, dot at right](frames/vlc2.png) | ![Room number at left, dot at right](frames/ass2.png) |

## A line break changed the result

Open **line-breaks.ass** on its own. The first sentence says “Your room is ready.” The second asks you to collect your key. At 4 seconds I replace the space between the two sentences with an ASS hard break (`\N`). At 8 seconds I put one pair of marks around each line, keeping the break.

| Automatic | Manual | Manual with a pair on each line |
| --- | --- | --- |
| ![Dot on the left](frames/wrap1.png) | ![Dot on the right](frames/wrap2.png) | ![Dot restored to the left](frames/wrap3.png) |

At 440 pixels of available width, the first dot moved to the right in the manual version. The third frame matched the first exactly. [All nine measured widths](frames/widths.csv) show the same match at 280, 320, 360, 400, 440 and 480. At 520, 560 and 600 the original fitted on one line. “Check frame” means the script could not identify two distinct lines. I inspected those three cases separately.

I used WrapStyle 0, encoding 1, 64-unit Arial, centre alignment, no outline or shadow and a 720p script. The two margins were equal. The comparison uses full greyscale frames before cropping. It holds for this sentence with these settings. It does not establish the best layout for other text.

## Repeat the test

The browser page and sample downloads need no special software. The steps below are for developers. Use a working copy in a clean folder. The examples require Node 20 or newer. Each output folder must be new.

```sh
node samples.mjs my-examples
```

For the wrapping experiment, use libass with its development headers, a C11 compiler and pkg-config. Use only the included synthetic scripts with the test renderer. The renderer reduces these black and white frames to a single channel. It is meant for this test only.

```sh
cc -std=c11 -O2 render.c $(pkg-config --cflags --libs libass) -o render
node measure.mjs ./render > my-widths.csv
./render 2 < my-examples/line-breaks.ass > manual.pgm
```

The width check looks at ink above 64 on a 0–255 scale. For these two lines it compares the height of the outermost continuous columns on the first line. A low dot and a much taller opposite end identify the dot’s side. Check the frames yourself if a font changes. The final two columns compare **every pixel**, independently of this rule.

To capture the Chrome and libass images, use a local Chrome installation with Playwright Core and Sharp. I used Node 25.1.0, Playwright Core 1.62.1 and Sharp 0.35.6. Use `node proof.mjs my-examples my-frames ./render` for just these two.

For the third playback setup add LibVLC 3 with its development headers and plugins. Make sure the library can find its own plugins. On systems where pkg-config exposes libvlc, run the following in the same directory.

```sh
cc -std=c11 -O2 check-srt.c $(pkg-config --cflags --libs libvlc) -lpthread -o check-srt
node proof.mjs my-examples all-frames ./render ./check-srt
```

The WebVTT track plays on a local blank canvas stream. LibVLC reads a temporary silent Y4M file. No camera, microphone or personal video is involved. The script records the caption area of each frame, including the first cue and two variants. In [the frame inventory](frames/frames.json), coordinates start at the top left. The stored pictures are crops. No text was typeset over the results.

## Background

[WebVTT](https://www.w3.org/TR/webvtt1/) explains how the first strong character affects direction. [W3C’s direction marks guide](https://www.w3.org/International/questions/qa-bidi-unicode-controls) explains isolates. [Aegisub’s ASS reference](https://aegisub.org/docs/latest/ass_tags/) describes hard breaks. [libass #661](https://github.com/libass/libass/issues/661) and [#741](https://github.com/libass/libass/issues/741) describe the wider wrapping problem. This small comparison does not resolve those issues.

Dinesh Babariya · [Creative Dinesh](https://creativedinesh.com/) · [Pixel Zeus](https://pixelzeus.com/branding-and-film/#night-desk) · 21 December 2026. Built with Codex assistance.
