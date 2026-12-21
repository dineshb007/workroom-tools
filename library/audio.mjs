const sampleRates = ['8000', '16000', '22050', '32000', '44100', '48000', '88200', '96000', '176400', '192000'];
const round = (n, places = 3) => Number(n.toFixed(places));
const signed = n => (n > 0 ? '+' : '') + n;
function table(text, width, max, format) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (!lines.length || lines.length > max) throw Error(`Enter 1 to ${max} non-empty lines.`);
  return lines.map((line, i) => {
    const cells = line.split('|').map(s => s.trim());
    if (cells.length !== width || cells.some(s => !s || s.length > 100)) throw Error(`Check row ${i + 1}. Use ${format} with up to 100 characters per entry.`);
    return cells;
  });
}

export default [
  {
    id: 'audio-loudness-gain', title: 'Podcast loudness and peaks',
    summary: 'Check whether a single gain change can bring an episode to your loudness target without exceeding your chosen peak limit.',
    prompt: 'I measured my episode at −20 LUFS integrated and −3 dBTP. Can I reach −16 LUFS and keep true peak at or below −1 dBTP with gain alone?',
    fields: [['measured', 'Integrated loudness in LUFS', 'number', -20, -100, 10], ['peak', 'Measured true peak in dBTP', 'number', -3, -100, 20], ['target', 'Target loudness in LUFS', 'number', -16, -100, 0], ['ceiling', 'True peak limit in dBTP', 'number', -1, -100, 0]],
    steps: ['Measure the full programme with an integrated loudness and true peak meter.', 'Subtract measured loudness from the target. Add this gain to the measured peak and compare it with the limit.', 'Use the smaller gain if peaks would exceed the limit. Review the mix and measure the final encoded file.'],
    limit: 'This is a uniform gain estimate. Gating, compression, limiting and encoding can affect final measurements.',
    example: ['Peak above limit at target in dB', '2'],
    run({ measured, peak, target, ceiling }) {
      const gain = target - measured, excess = Math.max(0, peak + gain - ceiling);
      const usable = Math.min(gain, ceiling - peak);
      return { 'Gain to reach target in dB': round(gain), 'Predicted true peak in dBTP': round(peak + gain), 'Peak above limit at target in dB': round(excess), 'Gain within peak limit in dB': round(usable), 'Estimated loudness at that gain in LUFS': round(measured + usable) };
    }
  },
  {
    id: 'audio-rate-mismatch', title: 'Wrong sample rate check',
    summary: 'Estimate how speed, pitch and length would change if a recording was tagged with the wrong sample rate.',
    prompt: 'My file plays for 441 seconds at its stated 48000 Hz. I suspect the recorder actually ran at 44100 Hz. What length and pitch change would that explain?',
    fields: [['current', 'Current playback rate in Hz', 'select', '48000', sampleRates], ['actual', 'Suspected recording rate in Hz', 'select', '44100', sampleRates], ['seconds', 'Current playback length in seconds', 'number', 441, 0.01, 864000]],
    steps: ['Check the current track rate and confirm the recorder clock setting from session notes.', 'Keep the sample count fixed. Divide current duration by the ratio of suspected to current rate.', 'Try the rate interpretation on a copy and compare it against a reference recording or a known musical pitch.'],
    limit: 'This models a wrong rate tag. Ordinary sample rate conversion preserves duration and pitch. A different project rate alone does not prove a fault.',
    example: ['Length at suspected rate in seconds', '480'],
    run({ current, actual, seconds }) {
      const ratio = Number(actual) / Number(current);
      return { 'Length at suspected rate in seconds': round(seconds / ratio, 6), 'Speed relative to current': round(100 * ratio, 5) + '%', 'Pitch change in semitones': round(12 * Math.log2(ratio), 4), 'Length change in seconds': round(seconds / ratio - seconds, 6) };
    }
  },
  {
    id: 'audio-pcm-storage', title: 'Multitrack recording space',
    summary: 'Estimate how much free disk space a recording session needs for uncompressed audio across all its input channels.',
    prompt: 'I am recording eight mono channels for 90 minutes at 48000 Hz and 24 bits. How much space do I need for the audio and a second copy?',
    fields: [['minutes', 'Recorded minutes per channel', 'number', 90, 0.1, 100000], ['channels', 'Recorded channels including stereo pairs', 'int', 8, 1, 512], ['rate', 'Sample rate in Hz', 'select', '48000', sampleRates], ['bits', 'Stored bits per sample', 'select', '24', ['16', '24', '32', '64']], ['copies', 'Total copies including original', 'int', 2, 1, 20]],
    steps: ['Count each mono channel once and each stereo track twice. Check the recorder’s stored sample width.', 'Multiply seconds by samples per second, bytes per sample and channels. Multiply again by the number of copies.', 'Compare the per-copy estimate with each drive’s free space and allow extra room for project files and retakes.'],
    limit: 'Uses decimal gigabytes and packed PCM samples. Headers, padding, edits and temporary files need additional space.',
    example: ['All copies in GB', '12.4416'],
    run({ minutes, channels, rate, bits, copies }) {
      const bytes = Math.round(minutes * 60 * Number(rate)) * (Number(bits) / 8) * channels;
      return { 'All copies in GB': round(bytes * copies / 1e9, 8), 'One copy in GB': round(bytes / 1e9, 8), 'One mono channel in MB': round(bytes / channels / 1e6, 6), 'Bytes per copy': bytes };
    }
  },
  {
    id: 'audio-beat-delay', title: 'Tempo matched delay times',
    summary: 'Set an echo effect in milliseconds when a plug-in has no tempo sync, with straight, dotted and triplet options.',
    prompt: 'I am mixing a song at 120 quarter-note beats per minute. What delays match straight, dotted and triplet eighth notes?',
    fields: [['bpm', 'Quarter-note beats per minute', 'number', 120, 10, 500], ['note', 'Note length', 'select', 'Eighth', ['Whole', 'Half', 'Quarter', 'Eighth', 'Sixteenth', 'Thirty-second']]],
    steps: ['Check that the session tempo counts quarter notes and choose the delay subdivision.', 'Divide 60,000 by tempo and scale to the note length. Multiply by 1.5 for dotted or two thirds for triplet timing.', 'Enter the chosen delay in milliseconds and listen against the beat.'],
    limit: 'Assumes steady tempo without swing. Tempo changes require separate settings or a synced effect.',
    example: ['Dotted delay in ms', '375'],
    run({ bpm, note }) {
      const beats = { Whole: 4, Half: 2, Quarter: 1, Eighth: 0.5, Sixteenth: 0.25, 'Thirty-second': 0.125 };
      const ms = 60000 / bpm * beats[note];
      return { 'Straight delay in ms': round(ms), 'Dotted delay in ms': round(1.5 * ms), 'Triplet delay in ms': round(ms * 2 / 3), 'Quarter note in ms': round(60000 / bpm) };
    }
  },
  {
    id: 'audio-voiceover-fit', title: 'Voiceover script timing',
    summary: 'Check whether a spoken script will fit a slot after leaving space for music, pauses or a closing sting.',
    prompt: 'I have six seconds at 120 words per minute, including a one-second sting. Will “Come behind the scenes and meet the team making your favourite show” fit?',
    fields: [['script', 'Spoken script only', 'textarea', 'Come behind the scenes and meet the team making your favourite show'], ['pace', 'Reading speed in words per minute', 'number', 120, 20, 500], ['slot', 'Total slot in seconds', 'number', 6, 0.1, 86400], ['pause', 'Seconds reserved for breaks and music', 'number', 1, 0, 86400]],
    steps: ['Paste the spoken words without stage directions and spell out numbers as the narrator will say them.', 'Divide the word count by the reading pace and add the reserved time. Compare with the slot.', 'Use the word budget for the next draft and time a real read before recording.'],
    limit: 'Estimates spoken English. Counts contractions and hyphenated words as one word each. Delivery and emphasis change the timing.',
    example: ['Words to cut at this pace', '2'],
    run({ script, pace, slot, pause }) {
      if (pause >= slot) throw Error('Reserve less time than the total slot so there is room for speech.');
      const words = script.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’‑-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu)?.length || 0;
      if (!words) throw Error('Enter the words to be read aloud.');
      const budget = Math.floor((slot - pause) * pace / 60 + 1e-9);
      const seconds = words * 60 / pace + pause;
      return { 'Estimated seconds including breaks': round(seconds, 2), 'Words in script': words, 'Word budget': budget, 'Words to cut at this pace': Math.max(0, words - budget), 'Time remaining in seconds': round(Math.max(0, slot - seconds), 2) };
    }
  },
  {
    id: 'audio-podcast-cuts', title: 'Podcast cut list planner',
    summary: 'Combine overlapping edit requests, predict the shorter running time and put cuts in reverse order for a ripple edit.',
    prompt: 'My original interview lasts 600 seconds. I want to remove seconds 10 to 24, 20 to 31.5 and 430 to 445 without counting overlaps twice.',
    fields: [['duration', 'Original length in whole seconds', 'int', 600, 1, 864000], ['ranges', 'Start | end in original seconds, one cut per line', 'textarea', '10 | 24\n20 | 31.5\n430 | 445']],
    steps: ['Use start and end points from the same original edit, in seconds with up to three decimal places.', 'Merge overlapping or touching ranges, then subtract their combined duration once from the original.', 'For a ripple edit, work from the last range backwards so earlier time references stay valid.'],
    limit: 'Assumes all tracks move together and each end point is excluded. Check joins by ear and allow for crossfades.',
    example: ['Seconds removed', '36.5'],
    run({ duration, ranges }) {
      const cuts = table(ranges, 2, 500, 'start | end').map(([a, b], i) => {
        if (![a, b].every(x => /^\d{1,6}(?:\.\d{1,3})?$/.test(x))) throw Error(`Use seconds with up to three decimal places on row ${i + 1}.`);
        const start = Math.round(Number(a) * 1000), end = Math.round(Number(b) * 1000);
        if (start >= end || end > duration * 1000) throw Error(`Keep row ${i + 1} in the recording with start before end.`);
        return [start, end];
      }).sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const cut of cuts) {
        const prev = merged.at(-1);
        if (prev && cut[0] <= prev[1]) prev[1] = Math.max(prev[1], cut[1]);
        else merged.push(cut);
      }
      const removed = merged.reduce((sum, [start, end]) => sum + end - start, 0);
      return { 'Remaining seconds': (duration * 1000 - removed) / 1000, 'Seconds removed': removed / 1000, 'Separate cuts': merged.length, 'Cut in this order, in seconds': merged.reverse().map(([a, b]) => a / 1000 + ' – ' + b / 1000).join('\n') };
    }
  },
  {
    id: 'audio-input-sheet', title: 'Recording input sheet',
    summary: 'Turn microphone and stereo source assignments into a numbered track list and spot double bookings on an interface.',
    prompt: 'I have six inputs. Jo uses input 2, the host uses 1 and the stereo keyboard starts at 3. I need an ordered input list and the spare channels.',
    fields: [['inputs', 'Available input channels', 'int', 6, 1, 128], ['sources', 'First input | source | mono or stereo', 'textarea', '2 | Jo | mono\n1 | Host | mono\n3 | Keyboard | stereo']],
    steps: ['Give each source its first input and mark it mono or stereo. A stereo source takes two consecutive inputs.', 'Expand each stereo pair into left and right, then check for repeated or unavailable channels.', 'Share the ordered list with the operator and confirm routing during the soundcheck.'],
    limit: 'Assumes stereo pairs start on the input you specify. Some interfaces restrict which channels can be paired.',
    example: ['Spare inputs', '5, 6'],
    run({ inputs, sources }) {
      const slots = new Map(), free = [], used = [];
      for (const [raw, name, mode] of table(sources, 3, 128, 'first input | source | mono or stereo')) {
        if (!/^\d{1,3}$/.test(raw) || Number(raw) < 1 || !/^(mono|stereo)$/i.test(mode)) throw Error('Use a positive input number and choose mono or stereo for each source.');
        const suffixes = mode.toLowerCase() === 'mono' ? [''] : [' L', ' R'];
        suffixes.forEach((suffix, i) => {
          const n = Number(raw) + i;
          if (n > inputs) throw Error(`${name} needs input ${n}, beyond the available channels.`);
          if (slots.has(n)) throw Error(`Input ${n} is assigned to both ${slots.get(n)} and ${name}.`);
          slots.set(n, name + suffix);
        });
      }
      for (let i = 1; i <= inputs; i++) {
        if (slots.has(i)) used.push(String(i).padStart(2, '0') + '  ' + slots.get(i));
        else free.push(i);
      }
      return { 'Channel list': used.join('\n'), 'Inputs in use': slots.size, 'Spare inputs': free.join(', ') || 'None' };
    }
  },
  {
    id: 'audio-transient-offset', title: 'Audio track alignment',
    summary: 'Measure a steady offset from a clap or drum hit and get a precise sample shift for a second track.',
    prompt: 'At 48000 Hz my clap begins at sample 102400 on the guide and sample 103120 on the mic. How far should I move the mic track?',
    fields: [['guide', 'Reference transient sample', 'int', 102400, 0, 99999999999], ['track', 'Second track transient sample', 'int', 103120, 0, 99999999999], ['rate', 'Session sample rate in Hz', 'select', '48000', sampleRates]],
    steps: ['Find the same transient on both tracks and read its sample position from a shared timeline origin.', 'Subtract the second position from the reference. A negative result means moving the second track earlier.', 'Nudge the second track, then compare another transient near the end and listen to the mix in mono.'],
    limit: 'A single shift cannot correct changing clock drift. Check the start of the track before moving it earlier.',
    example: ['Move second track', '720 samples earlier'],
    run({ guide, track, rate }) {
      const delta = guide - track;
      const samples = Math.abs(delta);
      return { 'Move second track': delta ? `${samples} ${samples === 1 ? 'sample' : 'samples'} ${delta < 0 ? 'earlier' : 'later'}` : 'Already aligned', 'Signed shift in samples': delta, 'Signed shift in ms': round(delta * 1000 / Number(rate), 6) };
    }
  },
  {
    id: 'audio-stem-lengths', title: 'Mix stem length check',
    summary: 'Compare the exact sample lengths of exported stems with the reference mix and flag short tails or extra audio.',
    prompt: 'My 48000 Hz mix is 5760000 samples long. Drums match, bass has 5759520 samples and vocals have 5762400. Which stems should I check?',
    fields: [['master', 'Reference length in samples', 'int', 5760000, 1, 99999999999], ['rate', 'Common sample rate in Hz', 'select', '48000', sampleRates], ['stems', 'Stem name | samples per channel', 'textarea', 'Drums | 5760000\nBass | 5759520\nVocals | 5762400']],
    steps: ['Confirm a common start and sample rate. Use sample counts per channel for both mono and stereo files.', 'Subtract the reference length from each stem length and convert the difference to milliseconds.', 'Check the reported tails and re-export any accidental differences from the same start and end points.'],
    limit: 'Equal sample counts do not establish sync or identical content. Reverb tails can legitimately extend beyond the reference.',
    example: ['Stems to review', '2'],
    run({ master, rate, stems }) {
      const seen = new Set(), issues = [], matched = [];
      for (const [name, length] of table(stems, 2, 300, 'stem name | samples')) {
        if (!/^\d{1,11}$/.test(length) || !Number(length)) throw Error('Enter a positive whole sample count of up to 11 digits per stem.');
        if (seen.has(name.toLowerCase())) throw Error('Use a distinct name for each stem.');
        seen.add(name.toLowerCase());
        const delta = Number(length) - master;
        if (delta) issues.push(`${name}  ${signed(delta)} ${Math.abs(delta) === 1 ? 'sample' : 'samples'} (${signed(round(delta * 1000 / Number(rate), 6))} ms)`);
        else matched.push(name);
      }
      return { 'Stems to review': issues.length, 'Differences from mix': issues.join('\n') || 'None', 'Matching lengths': matched.join('\n') || 'None', 'Reference seconds': round(master / Number(rate), 6) };
    }
  },
  {
    id: 'audio-note-tuning', title: 'Sample pitch and tuning',
    summary: 'Find the nearest musical note to a measured frequency and the fine-tuning adjustment for a sampler.',
    prompt: 'I measured a sustained sample at 445 Hz and my session uses A4 at 440 Hz. Which note is nearest and how many cents should I adjust it?',
    fields: [['hz', 'Measured fundamental in Hz', 'number', 445, 8, 22000], ['a4', 'A4 reference in Hz', 'number', 440, 400, 480]],
    steps: ['Use the fundamental of a steady pitched sound and check the session’s reference for A4.', 'Measure the pitch distance from A4 in equal semitones and round to the nearest note. Convert the remainder to cents.', 'Apply the suggested fine tuning and compare the sample with a reference tone.'],
    limit: 'Assumes twelve-tone equal temperament with middle C called C4. A strong overtone can give the wrong note.',
    example: ['Nearest note', 'A4'],
    run({ hz, a4 }) {
      const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
      const pitch = 69 + 12 * Math.log2(hz / a4), note = Math.round(pitch);
      const adjust = round((note - pitch) * 100, 2);
      return { 'Nearest note': names[(note % 12 + 12) % 12] + (Math.floor(note / 12) - 1), 'Target frequency in Hz': round(a4 * Math.pow(2, (note - 69) / 12), 5), 'Fine tuning in cents': signed(adjust), 'Direction': adjust > 0 ? 'Raise pitch' : adjust < 0 ? 'Lower pitch' : 'In tune to 0.01 cent' };
    }
  }
];
