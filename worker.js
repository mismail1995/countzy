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
            "Referrer-Policy": "strict-origin-when-cross-origin"
          }
        }
      )
    }

    return env.ASSETS.fetch(request)
  }
}
