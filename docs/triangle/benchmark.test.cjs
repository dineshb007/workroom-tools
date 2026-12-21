'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const math = require('mathjs');
const {upperTriangle,variants} = require('./benchmark.cjs');

test('Exact structural zero, including negative zero, distinct from tiny nonzero values', () => {
  assert.ok(upperTriangle([[0]]));
  assert.ok(upperTriangle([[2,4],[-0,0]]));
  assert.equal(upperTriangle([[1,4],[Number.MIN_VALUE,2]]),false);
  assert.equal(upperTriangle([[1,4],[-0.001,2]]),false);
});

test('Every strictly lower position is checked and the array remains unchanged', () => {
  const {a}=variants(10);
  for (let i=1;i<a.length;i++) {
    for (let j=0;j<i;j++) {
      a[i][j] = 1;
      assert.equal(upperTriangle(a),false);
      assert.equal(a[i][j],1);
      a[i][j] = 0;
    }
  }
  assert.ok(upperTriangle(a));
});

test('All benchmark inputs agree with known valid solution and fail at the intended boundaries', () => {
  for (const n of [16,64,128,256,512]) {
    const {a,b,early,late}=variants(n);
    assert.ok(upperTriangle(a));
    assert.equal(upperTriangle(early),false);
    assert.equal(upperTriangle(late),false);
    assert.deepEqual(math.usolve(a,b),Array.from({length:n},()=>[1]));
    assert.deepEqual(math.usolve(a,b.map(()=>0)),Array.from({length:n},()=>[0]));
  }
});

test('Original public report and a simpler matrix violate the precondition despite a non-zero determinant', () => {
  for (const [a,b] of [
    [[[0.10452846326765346,-120],[-0.9945218953682733,-0]],[-22.163070207475485,-59.419761706007094]],
    [[[1,2],[3,0]],[5,3]]
  ]) {
    assert.equal(upperTriangle(a),false);
    assert.notEqual(a[0][0]*a[1][1]-a[0][1]*a[1][0],0);
    assert.throws(()=>math.usolve(a,b), /singular/);
  }
});

test('Preconstructed dense-matrix control returns the same answers for both right-hand sides', () => {
  const {a,b}=variants(64);
  const matrix=math.matrix(a);
  assert.ok(upperTriangle(matrix.valueOf()));
  for (const target of [b,b.map(()=>0)]) {
    assert.deepEqual(math.usolve(matrix,target).valueOf(),math.usolve(a,target));
  }
});

test('The published two-by-two example needs a zero in its lower-left corner', () => {
  const before=[[-2,3],[2,1]], after=[[-2,3],[0,1]], b=[11,9];
  const x=math.usolve(before,b);
  assert.equal(upperTriangle(before),false);
  assert.deepEqual(x,[[8],[9]]);
  assert.deepEqual(math.multiply(before,x),[[11],[25]]);
  assert.ok(upperTriangle(after));
  assert.deepEqual(math.usolve(after,b),x);
  assert.deepEqual(math.multiply(after,x),[[11],[9]]);
});
