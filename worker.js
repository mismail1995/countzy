export default {
  async fetch(request, env) {
    const url = new URL(request.url)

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

    // Ensure search engines receive the sitemap with its required XML MIME type.
    if (url.pathname === "/sitemap.xml") {
      headers.set("Content-Type", "application/xml; charset=utf-8")
      headers.set("Cache-Control", "no-cache, max-age=0, must-revalidate")
    }

    // Vite asset filenames are content-hashed, so they can be cached for a year.
    // HTML documents must revalidate so visitors receive fresh deployments.
    if (url.pathname.startsWith("/assets/") && /-[A-Za-z0-9_-]{8,}\\./.test(url.pathname)) {
      headers.set("Cache-Control", "public, max-age=31536000, immutable")
    } else if ((headers.get("Content-Type") || "").includes("text/html")) {
      headers.set("Cache-Control", "no-cache, max-age=0, must-revalidate")
    }
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    })
  }
}
