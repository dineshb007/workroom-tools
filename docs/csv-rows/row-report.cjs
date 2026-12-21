// Returns positions in the imported data. A skipped line or a header has no data position.
function rowReport(Papa, text, {header=true, delimiter=',', newline='', skipEmptyLines=true, comments=false}={}) {
  if (typeof text !== 'string') throw TypeError('Supply the CSV text, not a path.')
  const issues = []
  let count = 0
  Papa.parse(text, {
    header, delimiter, newline, skipEmptyLines, comments,
    step({errors}) {
      const dataIndex = count++
      for (const {type,code} of errors) {
        if (type === 'Quotes' || type === 'FieldMismatch') {
          issues.push({code, dataIndex, dataRow:dataIndex+1})
        }
      }
    }
  })
  return {count,issues}
}

module.exports = {rowReport}

if (require.main === module) {
  const {readFileSync} = require('node:fs')
  try {
    const input = process.argv[2]
    if (!input) throw Error('Run node row-report.cjs orders.csv')
    const data = new TextDecoder('utf-8', {fatal:true}).decode(readFileSync(input))
    const {count,issues} = rowReport(require('papaparse'),data)
    console.log('Imported rows:',count)
    for (const {dataRow,dataIndex,code} of issues) {
      console.log('Data row '+dataRow+' · array index '+dataIndex+' · '+code)
    }
    if (!issues.length) console.log('No quote or field count warnings on the returned rows.')
    console.log('Data rows start at 1. The file header and empty lines are excluded. Check the source before editing.')
  } catch (error) {
    const missing = error.code === 'MODULE_NOT_FOUND'
    console.error(missing ? 'Install papaparse as shown in README.md first.' :
      process.argv[2] ? 'Could not process this file. Check that it is readable UTF-8 CSV.' : error.message)
    process.exitCode=1
  }
}
