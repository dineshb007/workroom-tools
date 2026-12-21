'use strict'
const {rowReport} = require('./row-report.cjs')
const assert = require('node:assert/strict')
const {resolve} = require('node:path')
const {samples} = require('./cases.cjs')
const Papa = process.argv[2] ? require(resolve(process.argv[2])) : require('papaparse')
let files = 0
for (const {input,options,expected} of samples()) {
  const report = rowReport(Papa,input,options)
  assert.equal(report.count,Papa.parse(input, options).data.length)
  assert.deepEqual(report.issues.map(i=>[i.code,i.dataIndex]).sort(),expected.slice().sort())
  assert(report.issues.every(i=>i.dataRow===i.dataIndex+1))
  files++
}
assert.equal(files,144)
console.log(files,'cases matched in the helper.')
