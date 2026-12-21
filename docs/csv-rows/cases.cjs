function *samples() {
  for (const delimiter of [',',';'])
  for (const newline of ['\n','\r\n'])
  for (const header of [false,true])
  for (const skipEmptyLines of [false,true,'greedy'])
  for (const lead of ['none','plain','multiline'])
  for (const malformed of ['in-field','unclosed']) {
    const options = { delimiter, newline, header, skipEmptyLines, comments:'#' }
    const row = (...parts) => parts.join(delimiter)
    const lines = []
    if (header) lines.push(row('id','name','qty'))
    if (lead === 'plain') lines.push(row(1,'desk',1))
    if (lead === 'multiline') lines.push(row(1,'"North'+newline+'desk"',1))
    lines.push('# A comment',skipEmptyLines === 'greedy' ? row(' ',' ',' ') : '')
    // Independently count output rows, starting at zero. A blank may survive.
    const blank = Number(lead !== 'none')
    const index = blank + Number(skipEmptyLines === false)
    const expected = []
    if (header && !skipEmptyLines) expected.push(['TooFewFields',blank])
    if (malformed === 'in-field') {
      lines.push(row(2,'"x"y"',7,9),row(3,'desk',1))
      expected.push(['InvalidQuotes',index])
      if (header) expected.push(['TooManyFields',index])
    } else {
      lines.push(row(2,'"desk'))
      expected.push(['MissingQuotes',index])
      if (header) expected.push(['TooFewFields',index])
    }
    yield {options, input:lines.join(newline), expected}
  }
}

module.exports = {samples}
