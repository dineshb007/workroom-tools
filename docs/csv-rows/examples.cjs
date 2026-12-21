'use strict'
const assert = require('node:assert/strict')
const { resolve } = require('node:path')

function capture(Papa,input,mode) {
  const options = {header:true, skipEmptyLines:true, delimiter:',', newline:'\n'}
  if (mode === 'whole') return Papa.parse(input,options)
  const data = [], errors = []
  Papa.parse(input,{...options,chunkSize:5,[mode](r) {
    if (mode === 'step') data.push(r.data)
    else data.push(...r.data)
    errors.push(...r.errors)
  }})
  return {data,errors}
}

function examples(before,after) {
  const results=[]
  for (const split of [false,true])
  for (const blank of [false,true]) {
    const records = ['id,item,qty',split ? '1,"Tea\ntray",1' : '1,"Tea tray",1']
    if (blank) records.push('')
    records.push('2,"Key"x",4,9','3,Cup,2')
    const input = records.join('\n')
    const mark = r => r.errors.map(e => [e.code,e.row])
    const modes = {}
    for (const mode of ['whole','chunk','step']) {
      const raw = capture(before,input,mode)
      const fixed = capture(after,input,mode)
      assert.deepEqual(raw.data,fixed.data)
      assert.equal(raw.data.length,3)
      assert.equal(raw.data[1].id,'2')
      assert.deepEqual(mark(fixed),[['InvalidQuotes',1],['TooManyFields',1]])
      modes[mode] = {original:mark(raw), proposal:mark(fixed)}
    }
    results.push({input,split,blank,line:records.join('\n').split('\n').findIndex(l=>l.startsWith('2,'))+1,modes})
  }
  return results
}
module.exports = {examples}
if (require.main === module) {
  const [before,after] = process.argv.slice(2)
  if (!before || !after) throw Error('Pass paths to the original and patched papaparse.js.')
  const results=examples(require(resolve(before)),require(resolve(after)))
  console.log(JSON.stringify(results,null,2))
}
