# Countzy

## Local development

1. Install Node.js (LTS recommended).
2. Open this project folder in a terminal.
3. Run `npm install`.
4. Run `npm run dev` and open the local URL shown by Vite.
5. Run `npm test` for the counter checks and `npm run build` for a production build.

## Phase 3 SEO pages

- `/` – homepage (free word counter online)
- `/essay-word-counter/` – essay word counter
- `/sentence-counter/` – sentence counter
- `/character-counter/` – online character count
- `/read-time-calculator/` – read time calculator

Each landing page has its own HTML title, meta description, canonical URL and initial HTML heading. The same browser-based counter is reused on each page. The sitemap is at `/sitemap.xml`.

For Apache/Hostinger hosting, keep `public/.htaccess` in the deployed `public` output so the clean trailing-slash URLs resolve to their HTML entry files.

## Phase 6 production readiness

- `public/404.html` is the branded not-found page copied into the production build.
- `public/.htaccess` includes clean SEO routes, baseline security headers, HSTS on HTTPS responses, and caching for static assets.
- `src/main.jsx` wraps the app in a React error boundary with a reload fallback.
- Run `npm run deployment:check` after `npm run build` to verify the deployment files exist in `dist/`.
- See `PHASE6-PRODUCTION-READINESS.md` for the Hostinger upload and live verification checklist.
