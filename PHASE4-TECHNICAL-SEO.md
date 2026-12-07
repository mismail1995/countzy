# Countzy Phase 4 – Technical SEO

## Changes
- Added page-level WebPage and BreadcrumbList JSON-LD to the four SEO landing pages.
- Added en-US alternate hreflang references matching each page's canonical URL.
- Added Twitter image alt metadata to landing pages.
- Standardized sitemap.xml and robots.txt.
- Added `npm run seo:check` to validate titles, descriptions, robots directives, canonical uniqueness, Open Graph/Twitter metadata, page schema, sitemap entries, and robots sitemap reference.

## Run checks
```cmd
npm run seo:check
npm test
npm run build
```

## Current production deployment
Countzy is configured for Cloudflare Workers static assets. The current production origin is:

`https://countzy.mismailfgei2015.workers.dev`

The custom `countzy.com` domain is not configured for this project and must not be used as a canonical or sitemap URL unless the owner explicitly chooses to connect it later.

1. Build the project with `npm run build`.
2. Deploy using the configured Cloudflare Worker and Wrangler environment when Cloudflare credentials/access are available.
3. Confirm the homepage and every canonical route return HTTP 200 on the workers.dev origin.
4. Confirm `/robots.txt` and `/sitemap.xml` load from the same origin.
5. In Google Search Console, add/verify the URL-prefix property `https://countzy.mismailfgei2015.workers.dev/`.
6. Submit `https://countzy.mismailfgei2015.workers.dev/sitemap.xml`.
7. Use URL Inspection to request indexing for the homepage and important tool pages.
8. Recheck Page Indexing and Core Web Vitals after Google has crawled the site.

## Important
- GitHub CI checks do not deploy the Cloudflare Worker. Confirm a successful Cloudflare deployment separately.
- No ranking or indexing guarantee is implied by metadata or schema.
- Google may choose not to show FAQ rich results; structured data does not guarantee a rich result.
- `hreflang` is included for the current en-US version only. Add more language versions only when real translated pages exist.
- The existing counter UI and counting logic have not been changed by this SEO phase.
