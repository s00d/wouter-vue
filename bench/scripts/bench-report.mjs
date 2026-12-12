// Prints the vitest JSON benchmark results as a table with ratios to the fastest.
import { readFileSync } from 'node:fs'

const file = process.argv[2] || 'node_modules/.cache/bench.json'
const report = JSON.parse(readFileSync(file, 'utf8'))
for (const f of report.testResults)
  for (const t of f.assertionResults)
    for (const b of t.benchmarks || []) {
      console.log(`\n${b.name}`)
      const rows = b.tasks.map((x) => ({
        name: x.name,
        p50: x.latency.p50,
        mean: x.latency.mean,
        p99: x.latency.p99,
      }))
      const best = Math.min(...rows.map((r) => r.p50))
      for (const r of rows.toSorted((a, z) => a.p50 - z.p50))
        console.log(
          `  ${r.name.padEnd(26)} p50 ${fmt(r.p50)}  mean ${fmt(r.mean)}  p99 ${fmt(r.p99)}  ${r.p50 === best ? 'fastest' : `x${(r.p50 / best).toFixed(1)} slower`}`
        )
    }

function fmt(ms) {
  return ms < 1 ? `${(ms * 1000).toFixed(1).padStart(7)} µs` : `${ms.toFixed(2).padStart(7)} ms`
}
