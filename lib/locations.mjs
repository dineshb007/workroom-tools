export function locateCSV({csv, delimiter='Comma', header='Yes'}={}) {
  const separator = new Map([['Comma', ','], ['Semicolon', ';'], ['Tab', '\t']]).get(delimiter);
  if (!separator) throw Error('Choose Comma, Semicolon or Tab.');
  if (header !== 'Yes' && header !== 'No') throw Error('Choose Yes or No for a header.');
  if (typeof csv !== 'string' || csv === '' || csv === '\uFEFF') throw Error('Enter at least one CSV record.');
  if (csv.length > 2 * 1024 * 1024) throw Error('Use at most 2,097,152 UTF-16 code units per scan.');
  if (csv.includes('\0')) throw Error('Use plain CSV text without null characters.');

  // Walk the original text without materialising any cell values.
  const rows = [], headerSize = header === 'Yes' ? 1 : 0;
  const newline = c => c === '\n' || c === '\r';
  let i = csv.charCodeAt(0) === 0xfeff ? 1 : 0;
  let line = 1, column = 1 + i, record = 1, field = 1, state = 'start';
  let openLine, openColumn, excess, width = 0, total = 0, findings = 0;
  let recovered = false, unclosed = false;

  function report(issue, detail, atLine = line, atColumn = column, atField = field) {
    findings++;
    if (rows.length >= 1000) return;
    const row = [atLine, atColumn, record, record - headerSize || 'Header', atField, issue, detail];
    rows.push(row);
    return row;
  }

  function finish() {
    total += field;
    if (total > 250000) throw Error('Use at most 250,000 fields per scan.');
    const counts = 'Expected ' + width + ', counted ' + field + '.';
    const caution = recovered ? ' Count is tentative.' : '';
    if (record === 1) width = field;
    else if (excess) excess[6] = counts + ' Check this separator.' + caution;
    else if (field < width && !unclosed) {
      report('Too few fields', counts + ' Check the record end.' + caution, line, column, field + 1);
    }
    excess = undefined;
    record++;
    field = 1;
    state = 'start';
  }

  while (i < csv.length) {
    const c = csv[i], next = csv[i+1];
    if (newline(c)) {
      if (state !== 'quoted') finish();
      i += c === '\r' && next === '\n' ? 2 : 1;
      line++;
      column = 1;
      continue;
    }
    if (state === 'quoted') {
      if (c === '"') {
        if (next === '"') {
          i += 2;
          column += 2;
          continue;
        }
        if (next === undefined || next === separator || newline(next)) state = 'plain';
        else {
          report('Unexpected quote', 'Check for a missing double quote or text after a closing quote. Field boundary uncertain.');
          state = 'recover';
          recovered = true;
        }
      }
    } else if (c === separator) {
      // Keep the separator location in source order. Fill in the count at record end.
      if (field === width) excess = report('Too many fields', '', line, column, field + 1);
      field++;
      state = 'start';
    } else if (state === 'start' && c === '"') {
      openLine = line;
      openColumn = column;
      state = 'quoted';
    } else if (state !== 'recover') {
      if (c === '"') {
        report('Unexpected quote', 'Quote inside an unquoted field. Field boundary uncertain.');
        state = 'recover';
        recovered = true;
      } else state = 'plain';
    }
    // After the first malformed quote in a field, resume at the next separator or line break.
    i += csv.codePointAt(i) > 0xffff ? 2 : 1;
    column++;
  }
  if (state === 'quoted') {
    unclosed = true;
    report('Unclosed quote', 'No closing quote before the end of input. Later record boundaries are uncertain.', openLine, openColumn);
  }
  if (unclosed || !newline(csv.at(-1))) finish();

  const records = record - 1;
  const headline = findings + (findings === 1 ? ' issue' : ' issues') + ' · ' +
    records + (records === 1 ? ' record' : ' records') + (findings > rows.length ? ' · first 1,000 issues only' : '');
  const note = [
    'Positions start at 1. Columns count Unicode characters, including tabs as one each.',
    headerSize ? 'Record 1 is the header.' : 'Record 1 is data row 1.',
    'The first record sets the width to ' + width + (width === 1 ? ' field.' : ' fields.'),
    width === 1 ? 'Check the delimiter if you expected more columns.' : '',
    records === 1 ? 'No second record to compare.' : '',
    recovered ? 'After a malformed quote, the next separator or line break is treated as a tentative boundary.' : '',
    unclosed ? 'The last open quote may hide later records.' : ''
  ].filter(Boolean).join(' ');
  return {headline, note, cols: ['Line', 'Column', 'Record', 'Data row', 'Field', 'Issue', 'Detail'], rows, filename: 'csv-locations.csv'};
}
