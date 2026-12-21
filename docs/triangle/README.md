# Input validation before math.js usolve

A full scan of the lower triangle can cost more than 5% of a call to the public function. Conversion from ordinary arrays to matrices can hide that cost. With a prepared dense matrix and a zero right-hand side, the existing routine skips arithmetic that a general structural check still has to perform.

This local experiment responds to the [4 November 2026 request in math.js #2333](https://github.com/josdejong/mathjs/issues/2333#issuecomment-6642395327) and the [related review](https://github.com/josdejong/mathjs/pull/3703). It measures an external check. It leaves math.js unchanged.

## Reproduce

Run these commands from this folder. The original experiment used Node v25.1.0, math.js 15.3.0, macOS arm64 and an Apple M2. Each benchmark command starts a fresh process. Run them sequentially.

~~~sh
npm install --prefix . --no-audit --no-save --ignore-scripts --no-fund --package-lock=false mathjs@15.3.0
node --test benchmark.test.cjs
node benchmark.cjs > new-array.json
node benchmark.cjs --prepared > new-prepared.json
~~~

## Method

- Generate square, dense arrays of ordinary finite numbers with 2 on the diagonal, zero below and alternating binary fractions above. Construct one target from row sums and one from zeroes. The expected answers are respectively all ones and all zeroes.
- Compare the existing public usolve call with the same call preceded by a strict row-major zero check below the diagonal. The prepared control uses a DenseMatrix built outside the timed section and its public valueOf method for the scan.
- Measure the scan separately. For rejected samples put a non-zero entry at either the first or last position below the diagonal. The failure tests time a Boolean return only. They skip the solver and any error construction.
- Warm up and calibrate calls per batch. The two solver paths share a batch size. Alternate their order across 16 paired batches per case and retain all raw values. The reported overhead is the median of the paired percentage changes. Separate column medians need not have that same ratio.
- Two fresh-process runs per input format are shown below. All times are microseconds per call. Each cell shows run 1 / run 2. Raw rounds and batch counts are in timings.json and repeat.json for arrays, prepared.json and prepared-repeat.json for prepared matrices.

## Ordinary arrays

| Size | Target | usolve | Guard + usolve | Paired change (%) | Scan alone | Early failure | Late failure |
|--:|:--|--:|--:|--:|--:|--:|--:|
| 16 | row sums | 19.34 / 20.59 | 19.89 / 20.75 | 3.6 / -0.3 | 0.141 / 0.148 | 0.008 / 0.009 | 0.137 / 0.149 |
| 16 | zero | 14.98 / 13.65 | 15.13 / 13.54 | 1.1 / 1.9 | 0.153 / 0.141 | 0.010 / 0.009 | 0.149 / 0.131 |
| 64 | row sums | 204.60 / 204.27 | 209.91 / 208.39 | 0.9 / 2.0 | 1.818 / 1.816 | 0.009 / 0.009 | 1.822 / 1.806 |
| 64 | zero | 146.83 / 160.55 | 143.56 / 163.30 | 2.0 / 2.0 | 1.643 / 1.858 | 0.008 / 0.009 | 1.640 / 1.836 |
| 128 | row sums | 791.98 / 828.57 | 786.78 / 826.24 | 1.0 / -0.2 | 7.240 / 7.126 | 0.008 / 0.008 | 6.930 / 7.265 |
| 128 | zero | 630.58 / 625.10 | 629.54 / 645.64 | 3.4 / 1.2 | 7.084 / 7.302 | 0.008 / 0.009 | 6.918 / 7.277 |
| 256 | row sums | 3712.40 / 3892.02 | 3721.10 / 4003.72 | 1.7 / 0.8 | 29.755 / 31.545 | 0.009 / 0.009 | 30.430 / 31.875 |
| 256 | zero | 2651.33 / 3047.20 | 2650.73 / 3122.39 | -1.4 / 5.9 | 30.103 / 34.615 | 0.009 / 0.010 | 30.698 / 35.915 |
| 512 | row sums | 15418.21 / 15893.19 | 15560.42 / 15616.92 | 3.0 / 2.0 | 115.852 / 122.606 | 0.008 / 0.009 | 113.102 / 120.652 |
| 512 | zero | 10768.01 / 10099.75 | 10439.91 / 10305.89 | -1.9 / 2.6 | 118.052 / 118.582 | 0.009 / 0.008 | 122.916 / 119.736 |

## Prepared dense matrices

| Size | Target | usolve | Guard + usolve | Paired change (%) | Scan alone | Early failure | Late failure |
|--:|:--|--:|--:|--:|--:|--:|--:|
| 16 | row sums | 5.43 / 4.88 | 5.71 / 5.12 | 1.7 / 2.6 | 0.120 / 0.117 | 0.014 / 0.014 | 0.116 / 0.114 |
| 16 | zero | 1.36 / 1.11 | 1.57 / 1.31 | 17.4 / 15.2 | 0.191 / 0.150 | 0.017 / 0.014 | 0.187 / 0.145 |
| 64 | row sums | 53.46 / 50.72 | 57.77 / 52.52 | 0.6 / 6.8 | 2.469 / 2.638 | 0.014 / 0.014 | 2.871 / 2.504 |
| 64 | zero | 4.56 / 4.90 | 6.92 / 7.55 | 52.5 / 52.9 | 2.270 / 2.545 | 0.014 / 0.015 | 2.320 / 2.559 |
| 128 | row sums | 184.98 / 180.93 | 192.19 / 194.72 | 5.1 / 5.9 | 9.114 / 9.089 | 0.014 / 0.013 | 9.127 / 9.363 |
| 128 | zero | 8.80 / 8.72 | 18.08 / 18.30 | 107.2 / 107.3 | 8.989 / 9.093 | 0.014 / 0.014 | 9.044 / 9.059 |
| 256 | row sums | 756.60 / 739.53 | 823.72 / 797.28 | 7.9 / 6.5 | 39.153 / 38.226 | 0.014 / 0.014 | 38.472 / 39.177 |
| 256 | zero | 17.35 / 18.05 | 54.20 / 55.43 | 211.2 / 206.3 | 36.306 / 36.162 | 0.014 / 0.014 | 36.366 / 35.895 |
| 512 | row sums | 3666.61 / 3943.31 | 4356.51 / 4528.85 | 20.8 / 17.1 | 152.429 / 156.471 | 0.014 / 0.015 | 148.099 / 160.258 |
| 512 | zero | 36.86 / 37.71 | 189.68 / 192.71 | 415.7 / 418.5 | 141.784 / 148.134 | 0.014 / 0.015 | 153.569 / 156.507 |

## Interpretation and limits

- With a 512 × 512 input, a successful scan must inspect 130,816 lower-triangle values. A violation in the first checked cell exits immediately. The last checked cell takes roughly a full scan. Very short early-exit timings include benchmark and function-call overhead.
- A separate full scan adds work even when the target vector is all zeroes. The prepared control isolates that effect from public array conversion. This is useful evidence for benchmarking checked and unchecked modes independently. The results cannot predict the cost of a check integrated into math.js.
- Negative paired changes represent measurement noise. A small number of batches, garbage collection, dynamic compilation and background work limit the precision of close differences. The two runs are observations on one machine, not a statistical guarantee.
- The check assumes square arrays of finite real numbers and exact zero. It accepts negative zero, rejects even a tiny non-zero entry below the diagonal and makes no decision about invertibility. It does not validate shape, tolerance policy, complex numbers, sparse matrices or custom numeric types.
- All six local tests passed. They cover each lower-triangle position in a small matrix, boundary failures, ordinary and prepared input controls, both targets and the reported cases. The [published example](https://mathjs.org/docs/reference/functions/usolve.html) in release 15.3.0 has a lower-left 2. Direct multiplication of the returned vector yields [11, 25] instead of the intended [11, 9]. A lower-left 0 makes the stated result correct. This example is already tracked in [issue 3759](https://github.com/josdejong/mathjs/issues/3759).
