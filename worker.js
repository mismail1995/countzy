export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // Urdu Nastaleeq OCR runs on Cloudflare Workers AI. Uploaded page images
    // are processed for this request only and are not written to storage.
    if (url.pathname === "/api/urdu-ocr") {
      if (request.method !== "POST") {
        return Response.json({ error: "Method not allowed" }, { status: 405 })
      }
      if (!env.AI) {
        return Response.json({ error: "Workers AI binding is not enabled for this deployment" }, { status: 503 })
      }

      try {
        const body = await request.json()
        const image = body?.image
        if (typeof image !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(image)) {
          return Response.json({ error: "A PNG, JPEG, or WebP page image is required" }, { status: 400 })
        }
        if (image.length > 7_000_000) {
          return Response.json({ error: "Page image is too large. Please use a smaller PDF page." }, { status: 413 })
        }

        const result = await env.AI.run("@cf/qwen/qwen3.8-27b", {
          messages: [
            {
              role: "system",
              content: "You are a precise OCR engine. Transcribe the visible document exactly. Preserve Urdu words in Urdu script, including Nastaliq. Preserve English in English. Keep original spelling, numbers, punctuation, line breaks, headings and reading order. Do not translate, summarize, correct, explain, or invent text. If a word is unreadable, mark it as [غیر واضح]. Return only the transcription."
            },
            {
              role: "user",
              content: [
                { type: "text", text: "Read all visible text on this page. Urdu Nastaliq and English may be mixed. Transcribe it exactly." },
                { type: "image_url", image_url: { url: image } }
              ]
            }
          ],
          max_tokens: 4096,
          temperature: 0,
          reasoning_effort: "low"
        })

        const text = result?.response
          || result?.choices?.[0]?.message?.content
          || result?.result?.response
          || ""
        if (!String(text).trim()) {
          return Response.json({ error: "OCR returned no readable text" }, { status: 502 })
        }

        return Response.json({ text: String(text).trim() }, {
          headers: {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "strict-origin-when-cross-origin"
          }
        })
      } catch (error) {
        console.error("Urdu OCR error:", error)
        return Response.json({ error: "Urdu OCR service could not process this page" }, { status: 502 })
      }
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
            "Referrer-Policy": "strict-origin-when-cross-origin"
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
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    })
  }
}
