'use strict';
const assert = require('node:assert/strict');
const os = require('node:os');
const {performance} = require('node:perf_hooks');
const math = require('mathjs');

// Precondition: a square, dense array of ordinary finite numbers.
// Only inspect entries below the diagonal. The diagonal may contain zero.
function upperTriangle(a) {
  for (let i = 1; i < a.length; i++) {
    const row = a[i];
    for (let j = 0; j < i; j++) if (row[j] !== 0) return false;
  }
  return true;
}

function sample(n) {
  // Exactly representable binary fractions. With x all ones, b is a row sum.
  const a = Array.from({length:n}, (_,i) => Array.from({length:n}, (_,j) =>
    i > j ? 0 : i === j ? 2 : ((i + j) % 2 ? 1 : -1) / 16));
  const b = a.map(row => row.reduce((sum,value) => sum + value,0));
  return {a,b};
}

function variants(n) {
  const {a,b} = sample(n);
  const early = a.map(row => row.slice());
  const late = a.map(row => row.slice());
  early[1][0] = 0.125;
  late[n-1][n-2] = 0.125;
  return {a,b,early,late};
}

let sink = 0;
function elapsed(f, count) {
  let value = 0;
  const start = performance.now();
  for (let i=0;i<count;i++) value += f();
  const ms = performance.now() - start;
  sink += value;
  return ms;
}

function calibrate(f) {
  let count = 1;
  while (count < 2000000) {
    const ms = elapsed(f,count);
    if (ms >= 4) return Math.max(1,Math.min(2000000,Math.ceil(count * 12 / ms)));
    count = Math.min(count*4,2000000);
  }
  return count;
}

function quantile(values,q) {
  const sorted = values.slice().sort((a,b)=>a-b);
  const pos = q*(sorted.length-1);
  const floor = Math.floor(pos);
  return sorted[floor] + (pos-floor)*(sorted[Math.ceil(pos)] - sorted[floor]);
}

function benchmark(n, zeroRhs, prepared) {
  const {a,b,early,late} = variants(n);
  if (zeroRhs) b.fill(0);
  // Control for the array-to-matrix conversion in the public array overload.
  const input = prepared ? math.matrix(a) : a;
  const earlyInput = prepared ? math.matrix(early) : early;
  const lateInput = prepared ? math.matrix(late) : late;
  const solve = prepared ? () => math.usolve(input,b).valueOf()[0][0] : () => math.usolve(input,b)[0][0];
  const scan = prepared ? () => upperTriangle(input.valueOf()) : () => upperTriangle(input);
  const cases = {
    solve,
    guarded: () => scan() ? solve() : 0,
    scan: () => Number(scan()),
    early: prepared ? () => Number(upperTriangle(earlyInput.valueOf())) : () => Number(upperTriangle(earlyInput)),
    late: prepared ? () => Number(upperTriangle(lateInput.valueOf())) : () => Number(upperTriangle(lateInput))
  };
  for (const [key,fn] of Object.entries(cases)) {
    const expected = key === 'scan' || (!zeroRhs && ['solve','guarded'].includes(key));
    assert.equal(fn(), Number(expected));
    elapsed(fn,3);
  }
  const rounds = 16;
  const counts = Object.fromEntries(Object.entries(cases).map(([key,fn]) => [key,calibrate(fn)]));
  counts.solve = counts.guarded = Math.max(counts.solve,counts.guarded);
  const times = Object.fromEntries(Object.keys(cases).map(k=>[k,[]]));
  for (let round = 0;round < rounds;round++) {
    const pairs = round%2 ? ['guarded','solve'] : ['solve','guarded'];
    const checks = round%2 ? ['late','early','scan'] : ['scan','early','late'];
    const order = round%4 < 2 ? pairs.concat(checks) : checks.concat(pairs);
    for (const key of order) times[key].push(elapsed(cases[key],counts[key])*1000/counts[key]);
  }
  const med = key => quantile(times[key],0.5);
  const ratios = times.guarded.map((ms,i)=>100*(ms/times.solve[i]-1));
  return {
    n, rhs:zeroRhs ? 'zero' : 'row sums', rounds, counts, solveUs:med('solve'), guardedUs:med('guarded'), scanUs:med('scan'),
    earlyUs:med('early'), lateUs:med('late'), scanPercent:100*med('scan')/med('solve'),
    pairedOverheadPercent:[0.25,0.5,0.75].map(q=>quantile(ratios,q)),
    samplesUs:times
  };
}

module.exports = {upperTriangle, sample, variants};
if (require.main === module) {
  const prepared = process.argv.includes('--prepared');
  const report = {
    node:process.version,mathjs:math.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0].model,
    input:prepared ? 'DenseMatrix' : 'Array',
    timings:[16,64,128,256,512].flatMap(n=>[benchmark(n,false,prepared),benchmark(n,true,prepared)])
  };
  assert.ok(sink > 0);
  console.log(JSON.stringify(report,null,2));
}
