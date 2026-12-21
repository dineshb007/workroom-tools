import test from 'node:test';
import assert from 'node:assert/strict';
import video from './video.mjs';
import audio from './audio.mjs';
import photography from './photography.mjs';

const items = new Map([...video, ...audio, ...photography].map(item => [item.id, item]));
function check(id, fn) {
  test(id, () => {
    const tool = items.get(id);
    const defaults = Object.fromEntries(tool.fields.map(([key, , , value]) => [key, value]));
    const run = changes => tool.run({ ...defaults, ...changes });
    assert.equal(String(run({})[tool.example[0]]), tool.example[1]);
    fn(run);
  });
}

check('video-frame-timecode', run => {
  const boundaries = [
    [0, '00:00:00;00'], [1799, '00:00:59;29'], [1800, '00:01:00;02'],
    [3598, '00:02:00;02'], [17981, '00:09:59;29'], [17982, '00:10:00;00'],
    [19782, '00:11:00;02'], [2589407, '23:59:59;29']
  ];
  for (const [frame, tc] of boundaries) assert.equal(run({ frame }).Timecode, tc);
  assert.throws(() => run({ frame: 2589408 }), /24 hours/);
  assert.equal(run({ frame: 3600, mode: '59.94 DF' }).Timecode, '00:01:00;04');
  assert.equal(run({ frame: 35964, mode: '59.94 DF' }).Timecode, '00:10:00;00');
  assert.equal(run({ frame: 5183999, mode: '60 NDF' }).Timecode, '23:59:59:59');
  assert.equal(run({ frame: 1800, mode: '29.97 NDF' }).Timecode, '00:01:00:00');
  assert.equal(run({ frame: 24000, mode: '23.976 NDF' })['Elapsed seconds'], 1001);
});

check('video-conform-duration', run => {
  const clip = run({ frames: 60000, source: '59.94', target: '23.976' });
  assert.equal(clip['Recorded seconds'], 1001);
  assert.equal(clip['Playback seconds'], 2502.5);
  assert.equal(clip['Speed setting'], '40%');
  assert.equal(run({ source: '24', target: '50' }).Playback, 'Faster');
});

check('video-edit-handles', run => {
  const r = run({ first: 0, last: 9, start: 7, end: 7, extra: 4 });
  assert.equal(r['Available range'], '3–9');
  assert.equal(r['Frames to send'], 7);
  assert.equal(r['Missing tail frames'], 2);
  assert.throws(() => run({ start: 999 }), /inside/);
  assert.throws(() => run({ start: 1090 }), /inside/);
});

check('video-render-gaps', run => {
  const r = run({ first: 0, last: 8, files: 'A.6.png\nA.2.PNG\nA.06.png\nA.3.png' });
  assert.equal(r['Missing frames'], 6);
  assert.equal(r['Render these frames'], '0–1, 4–5, 7–8');
  assert.equal(r['Repeated frame numbers'], '6');
  assert.throws(() => run({ files: 'A1001.exr\nB1002.exr' }), /prefix/);
  assert.throws(() => run({ files: 'A1000.exr' }), /outside/);
  assert.throws(() => run({ files: 'no-number.png' }), /filenames/);
  assert.throws(() => run({ files: '9'.repeat(30000) }), /255/);
});

check('video-chapter-list', run => {
  const lines = '00:00 Intro\n00:10 Act I\n00:20 Act II';
  assert.equal(run({ lines, seconds: 30 })['Description text'], lines);
  assert.throws(() => run({ lines: lines.replace('00:10', '00:09') }), /10 seconds/);
  assert.throws(() => run({ lines: lines.replace('00:20', '00:21'), seconds: 30 }), /10 seconds/);
  assert.throws(() => run({ lines: lines.replace('00:00', '00:01') }), /00:00/);
  assert.throws(() => run({ lines: '00:00 Start\n00:60 Finish' }), /MM:SS/);
});

check('video-review-notes', run => {
  const r = run({ notes: '01:00:01 B\n00:03 A\n00:03 C', seconds: 3602 });
  assert.equal(r['Review list'], '00:03\n• A\n• C\n\n01:00:01\n• B');
  assert.equal(r['Multiple comments at'], '00:03');
  assert.throws(() => run({ notes: '01:30 Late' }), /end/);
  assert.throws(() => run({ notes: '00:00 item\n'.repeat(201) }), /200/);
});

check('video-export-budget', run => {
  const r = run({ cap: 1, seconds: 3, audio: 256, reserve: 0 });
  assert.equal(r['Average video rate in kbps'], 2410);
  assert.ok(r['Estimated media in MB'] <= 1);
  assert.throws(() => run({ cap: 1, audio: 500 }), /no room/);
});

check('video-shutter-angle', run => {
  assert.equal(run({ rate: '25', angle: 90 })['Equivalent shutter speed'], '1/100 s');
  const full = run({ rate: '23.976', angle: 360 });
  assert.equal(full['Frame duration in ms'], full['Exposure in ms']);
});

check('video-slate-selects', run => {
  const r = run({ takes: '5b | 1 | PICK\n5B | 2 | pick\n5A | 1 | backup' });
  assert.equal(r['Shots needing a decision'], '5B (multiple picks)\n5A (no pick)');
  assert.throws(() => run({ takes: 'A | 01 | reject\na | 1 | pick' }), /repeated/);
  assert.throws(() => run({ takes: 'A | 0 | backup' }), /take number/);
});

check('video-montage-timing', run => {
  const r = run({ count: 3, rate: '25', seconds: 1, overlap: 3 });
  assert.equal(r['Final frame count'], 25);
  assert.equal(r['Base frames per picture'], 10);
  assert.match(r['Length adjustments'], /11 frames for the first 1/);
  assert.throws(() => run({ count: 3, seconds: 0.08, overlap: 0 }), /solo frame/);
  assert.throws(() => run({ count: 5, seconds: 1, overlap: 8 }), /solo frame/);
  assert.equal(run({ count: 2, seconds: 1, overlap: 23 })['Base frames per picture'], 24);
});

check('audio-loudness-gain', run => {
  const r = run({ measured: -13, peak: 1, target: -16, ceiling: -2 });
  assert.equal(r['Gain within peak limit in dB'], -3);
  assert.equal(r['Peak above limit at target in dB'], 0);
  assert.equal(run({ measured: -21, peak: -2 })['Estimated loudness at that gain in LUFS'], -20);
});

check('audio-rate-mismatch', run => {
  const r = run({ current: '48000', actual: '96000', seconds: 10 });
  assert.equal(r['Pitch change in semitones'], 12);
  assert.equal(r['Length at suspected rate in seconds'], 5);
  assert.equal(run({ actual: '48000' })['Length change in seconds'], 0);
});

check('audio-pcm-storage', run => {
  const r = run({ minutes: 1, channels: 2, bits: '16', rate: '44100', copies: 1 });
  assert.equal(r['Bytes per copy'], 10584000);
  assert.equal(r['All copies in GB'], 0.010584);
  assert.equal(run({ minutes: 0.17, channels: 1, bits: '16' })['Bytes per copy'], 979200);
});

check('audio-beat-delay', run => {
  const r = run({ bpm: 60, note: 'Half' });
  assert.equal(r['Straight delay in ms'], 2000);
  assert.equal(r['Dotted delay in ms'], 3000);
  assert.equal(r['Triplet delay in ms'], 1333.333);
});

check('audio-voiceover-fit', run => {
  const r = run({ script: 'It’s a well-known café.', pace: 60, slot: 5, pause: 1 });
  assert.equal(r['Words in script'], 4);
  assert.equal(r['Time remaining in seconds'], 0);
  assert.throws(() => run({ pause: 6 }), /room for speech/);
  assert.throws(() => run({ script: '…!' }), /read aloud/);
});

check('audio-podcast-cuts', run => {
  const r = run({ duration: 20, ranges: '14 | 20\n1.101 | 2\n0 | 1.101\n1 | 1.8\n7.101 | 8' });
  assert.equal(r['Separate cuts'], 3);
  assert.equal(r['Remaining seconds'], 11.101);
  assert.equal(r['Cut in this order, in seconds'], '14 – 20\n7.101 – 8\n0 – 2');
  assert.throws(() => run({ ranges: '5 | 5' }), /start before end/);
  assert.throws(() => run({ ranges: '0 | 600.001' }), /recording/);
  assert.throws(() => run({ ranges: '0 | 0.0011' }), /decimal/);
});

check('audio-input-sheet', run => {
  assert.equal(run({ sources: '1 | Keys | Stereo', inputs: 2 })['Spare inputs'], 'None');
  assert.throws(() => run({ sources: '1 | Keys | stereo\n2 | Guitar | mono' }), /Input 2/);
  assert.throws(() => run({ sources: '6 | Keys | stereo' }), /beyond/);
  assert.throws(() => run({ sources: '2 | Lead | unknown' }), /mono or stereo/);
});

check('audio-transient-offset', run => {
  assert.equal(run({ guide: 1, track: 0 })['Move second track'], '1 sample later');
  assert.equal(run({ guide: 0, track: 0 })['Move second track'], 'Already aligned');
  assert.equal(run({ guide: 0, track: 441, rate: '44100' })['Signed shift in ms'], -10);
});

check('audio-stem-lengths', run => {
  const r = run({ stems: 'Kick | 100\nLead | 52', master: 100 });
  assert.equal(r['Differences from mix'], 'Lead  -48 samples (-1 ms)');
  assert.equal(r['Matching lengths'], 'Kick');
  assert.throws(() => run({ stems: 'Bass | 4\nbass | 4' }), /distinct/);
  assert.throws(() => run({ stems: 'Bass | 4.2' }), /whole/);
});

check('audio-note-tuning', run => {
  assert.equal(run({ hz: 261.625565 })['Nearest note'], 'C4');
  assert.equal(run({ hz: 432, a4: 432 }).Direction, 'In tune to 0.01 cent');
  assert.equal(run({ hz: 219 }).Direction, 'Raise pitch');
  assert.equal(run({ hz: 880 })['Nearest note'], 'A5');
});

check('photo-nd-filter-time', run => {
  assert.equal(run({ base: '0.5', stops: 7 })['Whole minutes and remaining seconds'], '1 min 4 s');
  assert.equal(run({ base: '1/1000', stops: 2 })['Shutter setting'], '1/250 s');
  for (const base of ['0', '1/0', '-4', '1/200 s', '4+5']) assert.throws(() => run({ base }), /shutter time/);
});

check('photo-time-lapse-session', run => {
  const single = run({ length: 1, fps: 1, exposure: '1/125', interval: 1 });
  assert.equal(single['Time on location in seconds'], 0.008);
  assert.equal(single['Hours, minutes and seconds rounded up'], '00:00:01');
  assert.throws(() => run({ exposure: '2', interval: 1 }), /interval/);
});

check('photo-lens-framing', run => {
  const r = run({ orientation: 'Portrait', width: 36, height: 24, lens: 12, distance: 2 });
  assert.equal(r['Horizontal angle in degrees'], 90);
  assert.equal(r['Frame width in metres'], 4);
  assert.equal(r['Frame height in metres'], 6);
  assert.throws(() => run({ width: 13, height: 24 }), /longer/);
  assert.throws(() => run({ distance: 0.1 }), /close-ups/);
});

check('photo-focus-depth', run => {
  const r = run({ lens: 50, aperture: 5, blur: 0.05, focus: 10.05 });
  assert.equal(r['Far limit in metres'], 'Infinity');
  assert.equal(r['Near limit in metres'], 5.025);
  assert.equal(run({ lens: 50, aperture: 5, blur: 0.05, focus: 5.05 })['Far limit in metres'], 10.1);
  assert.throws(() => run({ focus: 0.05 }), /exceed/);
});

check('photo-raw-jpeg-pairs', run => {
  const r = run({ names: 'A.01.cr3\na.01.JpEg\nB.ARW\nB.DNG\nB.JPG\nC.jpg' });
  assert.equal(r['Complete pairs'], 1);
  assert.equal(r['Ambiguous or repeated names'], 'B.ARW / B.DNG / B.JPG');
  assert.equal(r['JPEG without RAW'], 'C.jpg');
  assert.throws(() => run({ names: 'D.XMP' }), /filename/);
  assert.throws(() => run({ names: 'roll/D.ARW' }), /filename/);
});

check('photo-camera-clock', run => {
  const r = run({ cameraDay: '2024-03-01', cameraTime: '00:00:05', trueDay: '2024-02-29', trueTime: '23:59:55', otherDay: '2024-03-01', otherTime: '00:00:01' });
  assert.equal(r['Signed offset in seconds'], -10);
  assert.equal(r['Corrected photo time'], '2024-02-29 23:59:51');
  assert.throws(() => run({ trueTime: '24:00:00' }), /HH:MM:SS/);
});

check('photo-hdr-bracket', run => {
  const r = run({ base: '1', count: '3', step: '2' });
  assert.equal(r['Darkest frame'], '1/4 s');
  assert.equal(r['Brightest frame'], '4 s');
  assert.equal(r['Total shutter time in seconds'], 5.25);
  assert.equal(run({ base: '1', count: '7', step: '1/3' })['Brightest frame'], '2 s');
  assert.throws(() => run({ base: '1/0' }), /shutter/);
});

check('photo-proof-selections', run => {
  const r = run({ chosen: '9, 1-3\n2, 9', prefix: 'A_', digits: 2, extension: 'NEF' });
  assert.equal(r.Filenames, 'A_09.NEF\nA_01.NEF\nA_02.NEF\nA_03.NEF');
  assert.equal(r['Repeated selections'], '2, 9');
  assert.throws(() => run({ chosen: '1-999999999', last: 999999999 }), /1000/);
  assert.throws(() => run({ chosen: '10-1' }), /ascending/);
  assert.throws(() => run({ chosen: '12,,34' }), /comma/);
});

check('photo-panorama-sweep', run => {
  const r = run({ sweep: 360, angle: 90, overlap: 20 });
  assert.equal(r['Photos needed'], 5);
  assert.equal(r['Rotation per shot in degrees'], 72);
  assert.equal(r['Last centre in degrees'], 288);
  assert.equal(run({ sweep: 40 })['Photos needed'], 1);
});

check('photo-card-capacity', run => {
  const r = run({ gb: 1, cards: 3, raw: 60, jpeg: 0, reserve: 0 });
  assert.equal(r['Shots using cards sequentially'], 48);
  assert.equal(r['Shots using mirrored card pairs'], 16);
  assert.equal(run({ cards: 1 })['Shots using mirrored card pairs'], 'Needs two cards');
  assert.throws(() => run({ raw: 0, jpeg: 0 }), /combined/);
});
