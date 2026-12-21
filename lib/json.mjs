// Extract a single complete container. Do not "repair" misleading output.
export function extractJSON({response}) {
  const source=response.trim();
  const start=source.search(/[\[{]/);
  const end=Math.max(source.lastIndexOf('}'),source.lastIndexOf(']'));
  if (start<0 || end<start) throw Error('Expected one complete JSON object or array.');
  const candidate=source.slice(start,end+1);
  const prefix=source.slice(0,start), suffix=source.slice(end+1);
  if (/^[\s,:"\d.+-]*(?:true|false|null)?\s*,\s*$/.test(prefix) || /^\s*[,:\]}]/.test(suffix))
    throw Error('Found a possible fragment or extra value. Paste only one complete response.');
  if (prefix.split('\n').at(-1).trim() || suffix.split('\n')[0].trim())
    throw Error('Put the object or array on its own lines. Inline text could be a citation or an example.');
  const fences=source.match(/^[ \t]*\x60{3}/gm) || [];
  if (fences.length && (fences.length!==2 || !/(?:^|\n)[ \t]*\x60{3}(?:json)?\s*$/i.test(prefix) ||
      !/^\s*\x60{3}(?:\s|$)/.test(suffix)))
    throw Error('Keep one complete JSON code block and remove other fences.');
  try { JSON.parse(candidate); }
  catch {throw Error('Invalid or ambiguous JSON. Check commas, quotes, extra objects and missing brackets. No values were guessed.');}

  // The grammar has been validated. Scan original tokens to retain exact numeric
  // spelling, including identifiers above Number.MAX_SAFE_INTEGER.
  const lines=[], seenKeys=[];
  let line='', depth=0, count=0, previous='';
  function flush() {
    if (line) lines.push('  '.repeat(depth)+line);
    line='';
  }
  for (const [token] of candidate.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\],:]|[^\s{}\[\],:"]+/gu)) {
    if (++count>125000) throw Error('Limit the response to 125,000 JSON tokens.');
    if (token==='{' || token==='[') {
      line+=token; seenKeys.push(new Set());
      if (depth>=48) throw Error('Maximum depth is 48 levels.');
      flush(); depth++;
    } else if (token==='}' || token===']') {
      flush(); depth--; seenKeys.pop();
      if (previous==='{' || previous==='[') line=lines.pop().trimStart()+token;
      else line=token;
    } else if (token===',') {
      line+=',';flush();
    } else if (token===':') {
      const key=JSON.parse(previous), set=seenKeys.at(-1);
      if (set.has(key)) throw Error('Duplicate key in an object. Resolve it before exporting.');
      set.add(key); line+=': ';
    } else line+=token;
    previous=token;
  }
  flush();
  return {headline:'One valid JSON '+(candidate[0]==='{'?'object':'array'),
    note:(prefix || suffix ? 'Removed surrounding text. ' : '')+'Original number tokens retained. Check the values and schema before using them.',
    text:lines.join('\n')+'\n',filename:'extracted.json'};
}
