# Countzy — Phase 6: Production Readiness

## Included changes
- Added Worker response security headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and HSTS.
- Added a React error boundary with a reload action. The fallback does not transmit the visitor's text.
- Added long-lived caching for Vite content-hashed assets and HTML revalidation.
- Added `npm run deployment:check` to confirm required deployment files and Worker configuration are present in `dist/` / project output.
- Configured the project for Cloudflare Workers static assets through `wrangler.jsonc` and `worker.js`.

## Run checks on Windows
Run each command separately from the project folder:

```cmd
npm ci
npm run build
npm test
npm run seo:check
npm run perf:check
npm run deployment:check
```

## Current hosting configuration
- Hosting target: Cloudflare Workers with static assets.
- Worker name: `countzy`.
- Static asset directory: `dist/`.
- Current public origin: `https://getcountzy.com/`.
- The custom `getcountzy.com` domain is connected to the production Worker. Do not use Hostinger, Apache, `.htaccess`, or `public_html` instructions for the current deployment.

## Cloudflare deployment checklist
1. Ensure the latest GitHub commit has passed Build and test and Countzy validation workflows.
2. Deploy the Worker using the configured Wrangler project and authorized Cloudflare credentials.
3. Open the workers.dev homepage and all canonical page routes; verify HTTP 200 and no missing assets.
4. Verify `/robots.txt` and `/sitemap.xml`.
5. Verify response security headers and cache behavior on the live Worker.
6. Submit the workers.dev sitemap in Google Search Console.

## Hosting and verification notes
- GitHub CI workflows validate source/build output; they do not themselves prove that Cloudflare has deployed the latest commit.
- `npm run deployment:check` checks generated files and configuration, not live HTTP status codes or headers.
- The Worker applies security headers and caching rules to asset responses. Verify actual behavior after deployment.
- No strict Content Security Policy is enabled in this phase because the current HTML includes inline theme and JSON-LD scripts. A safe CSP needs nonce/hash planning and a deployed-browser test rather than a broad policy that could break the app.
- The error boundary handles React render failures; it is not a server-side error logger and does not catch every browser/network error.
- HSTS does not itself enable HTTPS. Cloudflare must serve the site over HTTPS before browsers can honor the header.
