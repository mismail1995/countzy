import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve, join, extname } from 'node:path'
import { gzipSync } from 'node:zlib'

const root = resolve('dist/assets')
const budgets = { js: 200 * 1024, css: 50 * 1024, total: 250 * 1024 }
const totals = { js: 0, css: 0 }

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) walk(path)
    else {
      const ext = extname(path)
      if (ext === '.js' || ext === '.css') {
        const size = gzipSync(readFileSync(path)).length
        totals[ext === '.js' ? 'js' : 'css'] += size
      }
    }
  }
}

try {
  walk(root)
} catch {
  console.error('Performance audit could not find dist/assets. Run npm run build first.')
  process.exit(1)
}

const total = totals.js + totals.css
console.log(`Gzip estimates — JS: ${(totals.js / 1024).toFixed(1)} KB; CSS: ${(totals.css / 1024).toFixed(1)} KB; combined: ${(total / 1024).toFixed(1)} KB`)
const failures = []
if (totals.js > budgets.js) failures.push('JavaScript exceeds 200 KB')
if (totals.css > budgets.css) failures.push('CSS exceeds 50 KB')
if (total > budgets.total) failures.push('Combined assets exceed 250 KB')
if (failures.length) {
  failures.forEach((message) => console.error(`FAIL: ${message}`))
  process.exitCode = 1
} else console.log('Performance asset budgets passed. This is not a Lighthouse or Core Web Vitals score.')
