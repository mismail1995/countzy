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
npm run test
npm run build
```

## Deployment checklist
1. Upload the complete `dist` folder contents to the website document root.
2. Confirm `https://countzy.com/robots.txt` and `https://countzy.com/sitemap.xml` load publicly.
3. Open each canonical URL and verify it returns HTTP 200 (not a redirect loop or 404).
4. Add the domain property in Google Search Console and verify domain ownership.
5. Submit `https://countzy.com/sitemap.xml` in Search Console.
6. Use URL Inspection to request indexing for the homepage and four landing pages.
7. Recheck Page Indexing and Core Web Vitals after Google has crawled the site.

## Important
- No ranking or indexing guarantee is implied by metadata or schema.
- Google may choose not to show FAQ rich results; structured data does not guarantee a rich result.
- `hreflang` is included for the current en-US version only. Add more language versions only when real translated pages exist.
- The existing counter UI and counting logic have not been changed.
