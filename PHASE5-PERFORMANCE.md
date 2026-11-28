# Countzy — Phase 5: Performance & Speed Optimization

## Changes in this phase
- Removed a request for `/logo.png`, which was not present in `public/`; the header now uses the existing SVG favicon and text wordmark directly.
- Added browser `content-visibility` for below-the-fold informational sections so the browser can defer their rendering until needed.
- Added a reduced-motion accessibility rule.
- Added `npm run perf:check`, a repeatable production asset-size budget check based on gzip estimates.

## Run locally
```bash
npm install
npm run build
npm run perf:check
npm test
npm run seo:check
npm run preview
```

## What the performance check measures
It measures built JavaScript and CSS sizes after gzip compression. Budgets: JavaScript 200 KB, CSS 50 KB, combined 250 KB. This is a local asset budget, not a Lighthouse score or a guarantee of real-world loading speed.

## Manual browser checks
- Open DevTools → Network, enable Disable cache, reload and confirm there are no 404 requests (especially `/logo.png`).
- Test on mobile viewport and desktop viewport.
- Paste a long sample into the counter and confirm counts remain responsive.
- Run Lighthouse in Chrome DevTools for Performance, Accessibility, Best Practices and SEO; save the report for before/after comparison.
