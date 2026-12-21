// Node 18+ · write a clean set of fixtures to a new folder.
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {room,comparison,wrapExamples,assFile} from './comparison.mjs';
const output=process.argv[2] || 'caption-examples';
mkdirSync(output);
for (const type of ['srt','vtt','ass']) {
  writeFileSync(join(output,'room-label.'+type),comparison(room,type));
}
writeFileSync(join(output,'line-breaks.ass'),assFile(wrapExamples(),420));
