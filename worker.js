const SITEMAP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://countzy.mismailfgei2015.workers.dev/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/essay-word-counter/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/sentence-counter/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/character-counter/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/read-time-calculator/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/privacy-policy/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/terms-of-use/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/disclaimer/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/contact/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/about/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/blog/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/blog/how-to-count-words-in-an-essay/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/blog/word-count-vs-character-count/</loc></url>
  <url><loc>https://countzy.mismailfgei2015.workers.dev/blog/how-to-write-clear-sentences/</loc></url>
</urlset>`

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // Serve the sitemap directly from the Worker so Google receives XML,
    // even if the static-assets layer cannot resolve the public file.
    if (url.pathname === "/sitemap.xml" && request.method === "GET") {
      return new Response(SITEMAP_XML, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "no-cache, max-age=0, must-revalidate",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "strict-origin-when-cross-origin",
          "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
          "Strict-Transport-Security": "max-age=31536000"
        }
      })
    }

    // Cloudflare's edge country code is derived from the request IP.
    // Only the country code is returned; no IP address is stored or exposed.
    if (url.pathname === "/api/visitor") {
      const countryCode = request.cf?.country || "XX"
      return Response.json(
        { countryCode },
        {
          headers: {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
            "Strict-Transport-Security": "max-age=31536000"
          }
        }
      )
    }

    const assetResponse = await env.ASSETS.fetch(request)
    const headers = new Headers(assetResponse.headers)
    headers.set("X-Content-Type-Options", "nosniff")
    headers.set("X-Frame-Options", "DENY")
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
    headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    headers.set("Strict-Transport-Security", "max-age=31536000")

    // Vite asset filenames are content-hashed, so they can be cached for a year.
    // HTML documents must revalidate so visitors receive fresh deployments.
    if (url.pathname.startsWith("/assets/") && /-[A-Za-z0-9_-]{8,}\\./.test(url.pathname)) {
      headers.set("Cache-Control", "public, max-age=31536000, immutable")
    } else if ((headers.get("Content-Type") || "").includes("text/html")) {
      headers.set("Cache-Control", "no-cache, max-age=0, must-revalidate")
    }
    const response = new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    })

    // Add Google Analytics to every HTML page served by the Worker.
    if (request.method === "GET" && (headers.get("Content-Type") || "").includes("text/html")) {
      const analytics = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-R5SPTQKP4B"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-R5SPTQKP4B');</script>`
      return new HTMLRewriter()
        .on("head", { element(element) { element.append(analytics, { html: true }) } })
        .transform(response)
    }

    return response
  }
}
