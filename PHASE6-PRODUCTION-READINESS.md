# Countzy — Phase 6: Production Readiness

## Included changes
- Added baseline Apache response headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`.
- Added HSTS only on HTTPS responses. Enable/verify a valid SSL certificate before launch; HSTS does not itself enable HTTPS.
- Added a branded `404.html` and mapped it through Apache `ErrorDocument`.
- Added a React error boundary with a reload action. The fallback does not transmit the visitor's text.
- Added long-lived caching for Vite content-hashed CSS, JS and SVG assets.
- Added `npm run deployment:check` to confirm deployment files are present in `dist/`.
- Aligned `package.json` with the verified Vite 6.4.6 version reported during Phase 5 checks.

## Run checks on Windows
Run each command separately from the project folder:

```cmd
npm install
npm run build
npm test
npm run seo:check
npm run perf:check
npm run deployment:check
npm run preview
```

## Hostinger / Apache launch checklist
1. Confirm the domain's SSL certificate is active in Hostinger.
2. Upload the **contents** of `dist/` into the domain's document root (`public_html` for a typical Hostinger setup).
3. Confirm `.htaccess` and `404.html` were uploaded. Some file managers hide dotfiles; enable “show hidden files” before checking `.htaccess`.
4. Open each canonical page and confirm it returns HTTP 200.
5. Open a deliberately invalid URL and confirm the branded 404 page appears with an HTTP 404 status.
6. Confirm `https://countzy.com/robots.txt` and `https://countzy.com/sitemap.xml` load.
7. In browser DevTools → Network, check for missing assets and inspect response headers on the homepage.
8. Confirm the HTTPS version works before relying on HSTS. The included HSTS rule is sent only for HTTPS requests.
9. Submit the sitemap in Google Search Console and inspect the five canonical URLs.

## Hosting compatibility notes
- These server rules require Apache with `mod_rewrite` and `mod_headers`; caching directives use `mod_expires`. The `<IfModule>` guards prevent missing optional modules from causing a server error, but the associated feature will not work if its module is disabled.
- This project is a static Vite multi-page app. The `.htaccess` file is for Apache/Hostinger; it is not a configuration for Nginx, Cloudflare Pages, Netlify or Vercel.
- No strict Content Security Policy is enabled in this phase because the current HTML includes inline theme and JSON-LD scripts. A safe CSP needs nonce/hash planning and a deployed-browser test rather than a broad policy that could break the app.
- `npm run deployment:check` checks the generated files, not live hosting behavior. Verify the real HTTP status codes and headers after deployment.
- The error boundary handles React render failures; it is not a server-side error logger and does not catch every browser/network error.
- HSTS is not a substitute for enabling SSL or redirecting HTTP to HTTPS. Configure the HTTPS redirect in Hostinger after SSL is active.
