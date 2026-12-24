import { handleAdmin } from "./admin-auth.js"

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
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000"
}
const JSON_HEADERS = { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8" }
const ALLOWED_CATEGORIES = new Set(["general", "word-counter", "document-reading", "other"])
const MAX_REVIEW_BODY_BYTES = 8192

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS })
}

function isSameOrigin(request, url) {
  const origin = request.headers.get("Origin")
  if (!origin) return false
  try {
    const parsed = new URL(origin)
    return parsed.origin === url.origin
  } catch {
    return false
  }
}

async function readLimitedBody(request, maxBytes) {
  if (!request.body) return { tooLarge: false, text: "" }
  const reader = request.body.getReader()
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        return { tooLarge: true, text: "" }
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { tooLarge: false, text: new TextDecoder().decode(bytes) }
}

async function handleReviews(request, env, url) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...JSON_HEADERS, "Allow": "GET, POST, OPTIONS" } })
  }
  if (request.method !== "GET" && request.method !== "POST") {
    return json({ ok: false, message: "Method not allowed." }, 405)
  }

  // Do not pretend reviews are saved before the Cloudflare D1 binding exists.
  if (!env.REVIEWS_DB) {
    return json({ ok: false, code: "REVIEWS_UNAVAILABLE", message: "Reviews are temporarily unavailable. Please try again later." }, 503)
  }

  if (request.method === "GET") {
    try {
      const result = await env.REVIEWS_DB.prepare(
        "SELECT id, rating, category, message, display_name, created_at FROM reviews WHERE status = 'approved' ORDER BY created_at DESC LIMIT 50"
      ).all()
      const summary = await env.REVIEWS_DB.prepare(
        "SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS average FROM reviews WHERE status = 'approved'"
      ).first()
      return json({ ok: true, reviews: result.results || [], summary: { count: summary?.count || 0, average: summary?.average || 0 } })
    } catch {
      return json({ ok: false, message: "Reviews could not be loaded right now." }, 503)
    }
  }

  if (!isSameOrigin(request, url)) {
    return json({ ok: false, message: "Request origin could not be verified." }, 403)
  }

  // Apply the limiter only to POST submissions. GET review reads are not counted.
  // The IP is used only as an ephemeral rate-limit key; it is not stored in D1.
  if (!env.REVIEW_SUBMISSION_LIMITER) {
    return json({ ok: false, code: "REVIEWS_RATE_LIMIT_UNAVAILABLE", message: "Review submissions are temporarily unavailable. Please try again later." }, 503)
  }
  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown"
  let limitResult
  try {
    limitResult = await env.REVIEW_SUBMISSION_LIMITER.limit({ key: clientIp })
  } catch {
    // Fail closed if Cloudflare's rate-limit service is temporarily unavailable.
    return json({ ok: false, code: "REVIEWS_RATE_LIMIT_UNAVAILABLE", message: "Review submissions are temporarily unavailable. Please try again later." }, 503)
  }
  if (!limitResult?.success) {
    return json({ ok: false, code: "REVIEW_RATE_LIMITED", message: "Too many review submissions. Please wait a minute and try again." }, 429)
  }

  if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) {
    return json({ ok: false, message: "Please submit the review using the website form." }, 415)
  }
  const declaredLength = Number(request.headers.get("Content-Length") || 0)
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REVIEW_BODY_BYTES) {
    return json({ ok: false, message: "Review is too large." }, 413)
  }

  let data
  try {
    // Read incrementally so chunked requests cannot force an unbounded body allocation.
    const body = await readLimitedBody(request, MAX_REVIEW_BODY_BYTES)
    if (body.tooLarge) {
      return json({ ok: false, message: "Review is too large." }, 413)
    }
    data = JSON.parse(body.text)
  } catch {
    return json({ ok: false, message: "Invalid review submission." }, 400)
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return json({ ok: false, message: "Invalid review submission." }, 400)
  }
  // Hidden honeypot: bots that fill it are silently discarded.
  if (typeof data.website === "string" && data.website.trim()) {
    return json({ ok: true, status: "pending", message: "Thank you. Your review has been received for moderation." }, 202)
  }

  const rating = Number(data.rating)
  const category = typeof data.category === "string" ? data.category : "general"
  const message = typeof data.message === "string" ? data.message.trim() : ""
  const displayName = typeof data.displayName === "string" ? data.displayName.trim() : ""

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return json({ ok: false, message: "Please select a rating from 1 to 5 stars." }, 400)
  }
  if (!ALLOWED_CATEGORIES.has(category)) {
    return json({ ok: false, message: "Please select a valid review category." }, 400)
  }
  if (message.length < 10 || message.length > 2000) {
    return json({ ok: false, message: "Review must be between 10 and 2,000 characters." }, 400)
  }
  if (displayName.length > 40) {
    return json({ ok: false, message: "Name must be 40 characters or fewer." }, 400)
  }

  try {
    await env.REVIEWS_DB.prepare(
      "INSERT INTO reviews (rating, category, message, display_name, status) VALUES (?, ?, ?, ?, 'pending')"
    ).bind(rating, category, message, displayName || null).run()
    return json({ ok: true, status: "pending", message: "Thank you. Your review was submitted and is awaiting approval." }, 201)
  } catch {
    return json({ ok: false, message: "Your review could not be saved. Please try again later." }, 503)
  }
}

export default {
  // Run low-frequency maintenance without affecting visitor or admin requests.
  async scheduled(_controller, env) {
    if (!env.REVIEWS_DB) return

    const otpCutoff = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-24 hours')"
    const sessionCutoff = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days')"

    // Keep expired OTP records for 24 hours after expiry for short-term
    // operational review, then remove them.
    await env.REVIEWS_DB.prepare(
      "DELETE FROM admin_password_resets WHERE expires_at <= " + otpCutoff
    ).run()

    // Retain expired or revoked sessions for 30 days before cleanup.
    await env.REVIEWS_DB.prepare(
      "DELETE FROM admin_sessions WHERE expires_at <= " + sessionCutoff + " OR (revoked_at IS NOT NULL AND revoked_at <= " + sessionCutoff + ")"
    ).run()

    // Audit logs are intentionally retained; do not delete security evidence
    // until a separately reviewed retention policy is approved.
  },

  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname === "/sitemap.xml" && request.method === "GET") {
      return new Response(SITEMAP_XML, {
        status: 200,
        headers: { ...SECURITY_HEADERS, "Content-Type": "application/xml; charset=utf-8" }
      })
    }

    if (url.pathname === "/api/reviews") {
      return handleReviews(request, env, url)
    }

    if (url.pathname.startsWith("/api/admin/")) {
      if (!env.REVIEWS_DB) return json({ ok: false, message: "Admin service is temporarily unavailable." }, 503)
      return handleAdmin(request, env, url)
    }

    if (url.pathname === "/api/visitor" && request.method === "GET") {
      const countryCode = request.cf?.country || "XX"
      return Response.json({ countryCode }, { headers: SECURITY_HEADERS })
    }

    const assetResponse = await env.ASSETS.fetch(request)
    const headers = new Headers(assetResponse.headers)
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      if (key !== "Cache-Control") headers.set(key, value)
    }
    if (url.pathname.startsWith("/assets/") && /-[A-Za-z0-9_-]{8,}\./.test(url.pathname)) {
      headers.set("Cache-Control", "public, max-age=31536000, immutable")
    } else if ((headers.get("Content-Type") || "").includes("text/html")) {
      headers.set("Cache-Control", "no-cache, max-age=0, must-revalidate")
    }
    const response = new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    })

    // Google Analytics is already included in the site's HTML entry documents.
    // Do not inject it again here, or every page load can be counted twice.
    return response
  }
}
