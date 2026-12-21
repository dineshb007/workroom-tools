import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparison,room,checkCaption,first,second,wrapExamples} from '../docs/caption-order/comparison.mjs';

for(const format of ['srt','vtt','ass']){
  test('Caption comparison preserves the words and cue order in '+format,()=>{
    const texts=[room,'غُرفة C-005 جاهزة.', 'شُرفة ٢٠٤ – R007!','المكتب 02، من فضلك.'];
    for (const text of texts) {
      const file=comparison(text,format);
      const cues=format==='ass'?file.trim().split('\n').filter(l=>l.startsWith('Dialogue:')).map(l=>l.split(',,0,0,0,,')[1]):
        file.trim().split('\n\n').filter(l=>l.includes('-->')).map(l=>l.split('\n')[2]);
      assert.deepEqual(cues,[text,'\u200f'+text,'\u2067'+text+'\u2069']);
      if(format==='vtt')assert.ok(file.startsWith('WEBVTT\n\n'));
      const times=Array.from(file.matchAll(/0+:00:(\d\d)[.,]0{2,3}/g),m=>Number(m[1]));
      assert.deepEqual(times,[0,4,4,8,8,12]);
    }
  });
}
test('Reject markup, control characters, embedded direction marks and missing Arabic text',()=>{
  for(const value of [null,'',' ','B-007','D-١٢','<b>ع</b>','{\\p1}ع','B-204 & ع','ع\\Nب', 'ع\nب','س\u2029م','ع\0م',
    ...[0x61c,0x200e,0x200f,0x202a,0x202b,0x202c,0x202d,0x202e,0x2066,0x2067,0x2068,0x2069].map(c=>'غرفة'+String.fromCodePoint(c))]){
    assert.ok(checkCaption(value));assert.throws(()=>comparison(value,'srt'));
  }
  assert.throws(()=>comparison(room,'html'));
});
test('Limit applies to Unicode code points, leaving combining marks in place',()=>{
  assert.equal(checkCaption('غ'.repeat(119)+'🛎'),'');
  assert.ok(checkCaption('غ'.repeat(120)+'🛎'));
  assert.ok(checkCaption('غ\ud800'));
  assert.ok(checkCaption('غ '));
});
test('The line-break fixture changes only the boundary and explicit pairs',()=>{
  const [natural,manual,paired]=wrapExamples();
  assert.equal(natural,first+' '+second);
  assert.equal(manual,first+'\\N'+second);
  assert.equal(paired,'\u2067'+first+'\u2069\\N\u2067'+second+'\u2069');
});
