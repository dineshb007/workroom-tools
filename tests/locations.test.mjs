import {test} from 'node:test';
import assert from 'node:assert/strict';
import {locateCSV} from '../lib/locations.mjs';
import {readCSV, toCSV, mapCSVColumns} from '../lib/tables.mjs';

const positions = result => result.rows.map(row => row.slice(0, 6));

test('headerless mapping keeps the first row, leading zeros, quotes and embedded newlines',()=>{
  const r=mapCSVColumns({csv:'\uFEFF001,"a, b"\r\n002,"c""d\r\ne"\n',names:'ID\nNote'});
  assert.deepEqual(JSON.parse(r.text),[{ID:'001',Note:'a, b'},{ID:'002',Note:'c"d\ne'}]);
});

test('duplicate or unsafe column names and empty input stop before mapping',()=>{
  for(const names of ['code\n code ','one\n\ntwo','name\nconstructor','__proto__','prototype',' ']){
    assert.throws(()=>mapCSVColumns({names,csv:'1,2'}),/unique|column names/);
  }
  assert.throws(()=>mapCSVColumns({names:'one',csv:''}),/at least one/);
});

test('a short row points to the original physical line with no partial download',()=>{
  assert.throws(()=>mapCSVColumns({names:'one\ntwo',csv:'1,"a\nb"\n2'}),/line 3/);
  assert.throws(()=>mapCSVColumns({names:'one\ntwo',csv:'hi,"there'}),/line 1/);
});

test('PapaParse 432, unindented input keeps header and data numbering consistent', () => {
  const report = locateCSV({csv:'a,b,c\n1,2,3,\n4,"5"5",6\n7,8,9'});
  assert.equal(report.filename, 'csv-locations.csv');
  assert.equal(report.headline, '2 issues · 4 records');
  assert.deepEqual(report.cols, ['Line', 'Column', 'Record', 'Data row', 'Field', 'Issue', 'Detail']);
  assert.deepEqual(positions(report), [
    [2, 6, 2, 1, 4, 'Too many fields'],
    [3, 5, 3, 2, 2, 'Unexpected quote']
  ]);
  assert.match(report.rows[0][6], /Expected 3, counted 4/);
});

test('The quote and extra field point to the same data row', () => {
  const report = locateCSV({csv:'a,b,c\n4,"5"5",6,7\n7,8,9'});
  assert.equal(report.headline, '2 issues · 3 records');
  assert.deepEqual(positions(report), [
    [2, 5, 2, 1, 2, 'Unexpected quote'],
    [2, 10, 2, 1, 4, 'Too many fields']
  ]);
  assert.match(report.rows[1][6], /tentative/);
  assert.match(report.note, /tentative boundary/);
});

test('PapaParse 929, flag the first suspect quote and recover without a speculative width error', () => {
  const csv = '"heading 1","heading 2"\n"a "quoted string"","this is fine"\n"this is ok","this is good too"';
  const report = locateCSV({csv});
  assert.deepEqual(positions(report), [[2, 4, 2, 1, 1, 'Unexpected quote']]);
  assert.doesNotMatch(JSON.stringify(report), /quoted string|this is fine|heading 1/);
});

test('Missing fields point one character past the record, with and without a final newline', () => {
  for (const end of ['', '\n', '\r', '\r\n']) {
    assert.deepEqual(positions(locateCSV({csv:'A,B,C,D\r\nalpha,9'+end})), [[2, 8, 2, 1, 3, 'Too few fields']]);
  }
});

test('A quote in a bare cell plus a short row gives two distinct locations', () => {
  const report = locateCSV({csv:'a,b,c\n1,xx"yy\nok,ok,ok'});
  assert.deepEqual(positions(report), [[2, 5, 2, 1, 2, 'Unexpected quote'], [2, 8, 2, 1, 3, 'Too few fields']]);
  assert.match(report.rows[1][6], /tentative/);
});

test('Record numbering survives CRLF, embedded LF, doubled quotes and a bare CR', () => {
  const csv = 'A,B\r\n"one,\r\ntwo","say ""hi"""\r3,"a\nb",4\n5';
  const report = locateCSV({csv});
  assert.deepEqual(positions(report), [[5, 3, 3, 2, 3, 'Too many fields'], [6, 2, 4, 3, 2, 'Too few fields']]);
  assert.equal(report.headline, '2 issues · 4 records');
});

test('Missing closing quotes point to the opening character, without inventing later rows', () => {
  for (const suffix of ['', '\r\n']) {
    const report = locateCSV({csv:'A,B,C\n"one\nmore","still\nopen\n1,2,3' + suffix});
    assert.deepEqual(positions(report), [[3, 7, 2, 1, 2, 'Unclosed quote']]);
    assert.match(report.note, /hide later records/);
    assert.equal(report.headline, '1 issue · 2 records');
  }
});

test('Header choice only changes data numbering and preserves a malformed header location', () => {
  const csv = '\uFEFF"🪴"z",B\n🧵,x,3\nC';
  for (const header of ['Yes','No']) {
    const report = locateCSV({csv,header});
    const offset = header === 'Yes' ? 1 : 0;
    assert.deepEqual(positions(report), [
      [1, 4, 1, offset ? 'Header' : 1, 1, 'Unexpected quote'],
      [2, 4, 2, 2-offset, 3, 'Too many fields'],
      [3, 2, 3, 3-offset, 2, 'Too few fields']
    ]);
  }
});

test('Semicolons and tabs separate fields only when selected and outside quotes', () => {
  for (const [delimiter, sep] of [['Semicolon',';'], ['Tab','\t']]) {
    const csv = ['a'+sep+'b', '"x'+sep+'y"'+sep+'a,b', '1'+sep+'2'+sep, 'x'].join('\n');
    assert.deepEqual(positions(locateCSV({csv,delimiter,header:'No'})), [
      [3, 4, 3, 3, 3, 'Too many fields'], [4, 2, 4, 4, 2, 'Too few fields']
    ]);
  }
});

test('Empty cells are present fields, a blank line is a record, a trailing newline adds no record', () => {
  const report = locateCSV({csv:'A,B,C\n,,\n\n"","",""\n'});
  assert.deepEqual(positions(report), [[3, 1, 3, 2, 2, 'Too few fields']]);
  assert.equal(report.headline, '1 issue · 4 records');
  assert.match(locateCSV({csv:'A;B\n1;2'}).note, /Check the delimiter/);
  assert.match(locateCSV({csv:'A,B,C'}).note, /No second record/);
});

test('An early extra field keeps its separator position even when the field ends on a later line', () => {
  const report = locateCSV({csv:'A,B\n1,2,"three\nlines",x"y,z'});
  assert.deepEqual(positions(report), [[2, 4, 2, 1, 3, 'Too many fields'], [3, 9, 2, 1, 4, 'Unexpected quote']]);
  assert.match(report.rows[0][6], /Expected 2, counted 5/);
});

test('Valid multiline tables round-trip through the independent CSV writer and strict reader', () => {
  const values = ['a,b', 'a"b', 'two\nlines', 'three\r\nshort\rlines', '🪴', '', 'a\tb', 'a;b', '"', ' " '];
  for (let width=2; width<=8; width++) {
    const header = Array.from({length:width}, (_,i) => 'field'+i);
    const data = Array.from({length:20}, (_,i) => header.map((_,j) => values[(i+3*j) % values.length]));
    const csv = toCSV([header, ...data]);
    const parsed = readCSV(csv);
    assert.deepEqual(parsed.rows.map(r=>r.fields), data.map(row=>row.map(s=>s.replace(/\r\n?/g,'\n'))));
    const clean = locateCSV({csv});
    assert.deepEqual(clean.rows, []);
    assert.equal(clean.headline, '0 issues · 21 records');
    const nextLine = csv.split(/\r\n|\r|\n/).length;
    assert.deepEqual(positions(locateCSV({csv:csv+'short'})), [[nextLine, 6, 22, 21, 2, 'Too few fields']]);
  }
});

test('Only locations and diagnostics appear in the downloadable table', () => {
  const report = locateCSV({csv:'internal,identifiers\nsecret,"sensitive"copy",=confidential\n"unseen'});
  const file = toCSV([report.cols, ...report.rows]);
  assert.doesNotMatch(JSON.stringify(report)+file, /internal|identifiers|secret|sensitive|confidential|unseen/);
  assert.deepEqual(readCSV(file).rows.map(r=>r.fields), report.rows.map(r=>r.map(String)));
});

test('Reject invalid options, null characters and oversized text or field counts', () => {
  for (const csv of ['', '\uFEFF', 42, null, undefined]) assert.throws(()=>locateCSV({csv}), /record/);
  assert.throws(()=>locateCSV({csv:'x',delimiter:'constructor'}), /Comma/);
  assert.throws(()=>locateCSV({csv:'x',header:true}), /Yes/);
  assert.throws(()=>locateCSV({csv:'a\0b'}), /null/);
  assert.throws(()=>locateCSV({csv:'x'.repeat(2097153)}), /2,097,152/);
  assert.equal(locateCSV({csv:','.repeat(249999)}).rows.length, 0);
  assert.throws(()=>locateCSV({csv:','.repeat(250000)}), /250,000/);
});

test('Issue output is capped with a visible count even in command-line output', () => {
  const report = locateCSV({csv:'A,B\n'+'x\n'.repeat(1001)});
  assert.equal(report.rows.length, 1000);
  assert.equal(report.headline, '1001 issues · 1002 records · first 1,000 issues only');
  assert.equal(report.rows[999][0], 1001);
});
