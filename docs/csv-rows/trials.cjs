'use strict'
const assert = require('node:assert/strict')
const { resolve } = require('node:path')
const builds = process.argv.slice(2).map(path => [path, require(resolve(path))])
if (!builds.length) throw Error('Pass the path to at least one papaparse.js file.')

function parse(Papa, sample, mode, size) {
  const options = { ...sample.options }
  if (mode === 'whole') return Papa.parse(sample.input, options)
  const data = [], errors = []
  Papa.parse(sample.input, { ...options, chunkSize: size, [mode](result) {
    if (mode === 'step') data.push(result.data)
    else data.push(...result.data)
    errors.push(...result.errors)
  } })
  return {data, errors}
}

const {samples} = require('./cases.cjs')

function marks(errors) {
  return errors.map(e => [e.code,e.row]).sort()
}

const modes = [['whole',0], ...[1,2,3,7,11,17].flatMap(n => [['chunk',n],['step',n]])]
const scores = builds.map(([file]) => ({file, comparisons:0, passed:0, dataChanges:0, firstDifference:null}))
let total = 0
for (const sample of samples()) {
  total++
  for (const [mode,size] of modes) {
    let first
    for (const [k,[file,Papa]] of builds.entries()) {
      const result = parse(Papa,sample,mode,size)
      const actual = marks(result.errors)
      const table = scores[k]
      const expected = sample.expected.slice().sort()
      if (!k) first = result.data
      if (JSON.stringify(result.data) !== JSON.stringify(first)) table.dataChanges++
      table.comparisons++
      if (JSON.stringify(actual) === JSON.stringify(expected)) table.passed++
      else if (!table.firstDifference) table.firstDifference = {input:sample.input, mode, size, options:sample.options, expected, actual}
    }
  }
}
assert.equal(total,144)
console.log(JSON.stringify({inputs:total, modes:modes.length, scores},null,2))
if (builds.length > 1) {
  const last = scores.at(-1)
  assert.equal(last.passed,last.comparisons,'Last build differs from the expected warnings')
  assert.equal(last.dataChanges,0,'Last build changed the parsed data')
}
