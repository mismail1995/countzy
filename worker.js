const SITEMAP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://getcountzy.com/</loc></url>
  <url><loc>https://getcountzy.com/essay-word-counter/</loc></url>
  <url><loc>https://getcountzy.com/sentence-counter/</loc></url>
  <url><loc>https://getcountzy.com/character-counter/</loc></url>
  <url><loc>https://getcountzy.com/read-time-calculator/</loc></url>
  <url><loc>https://getcountzy.com/privacy-policy/</loc></url>
  <url><loc>https://getcountzy.com/terms-of-use/</loc></url>
  <url><loc>https://getcountzy.com/disclaimer/</loc></url>
  <url><loc>https://getcountzy.com/contact/</loc></url>
  <url><loc>https://getcountzy.com/about/</loc></url>
  <url><loc>https://getcountzy.com/blog/</loc></url>
  <url><loc>https://getcountzy.com/blog/how-to-count-words-in-an-essay/</loc></url>
  <url><loc>https://getcountzy.com/blog/word-count-vs-character-count/</loc></url>
  <url><loc>https://getcountzy.com/blog/how-to-write-clear-sentences/</loc></url>
</urlset>`

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000"
}

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { ...SECURITY_HEADERS, "Cache-Control": "no-store" }
  })
}

async function handleReviews(request, env) {
  if (!env.REVIEWS_DB) {
    return json({ error: "Reviews are not available yet. Please try again later." }, 503)
  }

  if (request.method === "GET") {
    try {
      const result = await env.REVIEWS_DB.prepare(
        "SELECT id, rating, category, message, display_name, created_at FROM reviews WHERE status = 'approved' ORDER BY created_at DESC LIMIT 20"
      ).all()
      const summary = await env.REVIEWS_DB.prepare(
        "SELECT COUNT(*) AS review_count, ROUND(AVG(rating), 1) AS average_rating FROM reviews WHERE status = 'approved'"
      ).first()
      return json({
        reviews: result.results || [],
        reviewCount: Number(summary?.review_count || 0),
        averageRating: Number(summary?.average_rating || 0)
      })
    } catch {
      return json({ error: "Reviews could not be loaded right now." }, 503)
    }
  }

  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405)
  }

  // Accept submissions only from this exact site origin.
  const origin = request.headers.get("Origin")
  const requestOrigin = new URL(request.url).origin
  if (!origin || origin !== requestOrigin) {
    return json({ error: "This submission could not be verified." }, 403)
  }

  if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) {
    return json({ error: "Please submit the review in the supported format." }, 415)
  }

  const declaredLength = Number(request.headers.get("Content-Length") || 0)
  if (declaredLength > 8192) {
    return json({ error: "Your review is too large." }, 413)
  }

  let body
  try {
    const raw = await request.text()
    if (new TextEncoder().encode(raw).byteLength > 8192) {
      return json({ error: "Your review is too large." }, 413)
    }
    body = JSON.parse(raw)
  } catch {
    return json({ error: "Please check the review details and try again." }, 400)
  }

  // Honeypot field: ordinary visitors leave this hidden field empty.
  if (typeof body.website === "string" && body.website.trim()) {
    return json({ message: "Thank you. Your review has been received for moderation." }, 202)
  }

  const rating = Number(body.rating)
  const message = typeof body.message === "string" ? body.message.trim() : ""
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : ""
  const categories = ["general", "word-counter", "document-reading", "other"]
  const category = categories.includes(body.category) ? body.category : "general"

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return json({ error: "Please select a rating from 1 to 5 stars." }, 400)
  }
  if (message.length < 10 || message.length > 2000) {
    return json({ error: "Please write a review between 10 and 2,000 characters." }, 400)
  }
  if (displayName.length > 40) {
    return json({ error: "Your display name must be 40 characters or fewer." }, 400)
  }

  try {
    await env.REVIEWS_DB.prepare(
      "INSERT INTO reviews (rating, category, message, display_name, status) VALUES (?, ?, ?, ?, 'pending')"
    ).bind(rating, category, message, displayName || null).run()
    return json({
      message: "Thank you. Your review has been received and is waiting for approval."
    }, 202)
  } catch {
    return json({ error: "Your review could not be saved. Please try again later." }, 503)
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname === "/api/reviews") {
      return handleReviews(request, env)
    }

    // Serve the sitemap directly from the Worker so Google receives XML.
    if (url.pathname === "/sitemap.xml" && request.method === "GET") {
      return new Response(SITEMAP_XML, {
        status: 200,
        headers: {
          ...SECURITY_HEADERS,
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "no-cache, max-age=0, must-revalidate"
        }
      })
    }

    // Only the country code is returned; no IP address is stored or exposed.
    if (url.pathname === "/api/visitor") {
      const countryCode = request.cf?.country || "XX"
      return json({ countryCode })
    }

    const assetResponse = await env.ASSETS.fetch(request)
    const headers = new Headers(assetResponse.headers)
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) headers.set(key, value)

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

    if (request.method === "GET" && (headers.get("Content-Type") || "").includes("text/html")) {
      const analytics = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-R5SPTQKP4B"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-R5SPTQKP4B');</script>`
      return new HTMLRewriter()
        .on("head", { element(element) { element.append(analytics, { html: true }) } })
        .transform(response)
    }

    return response
  }
}
