const SESSION_SECONDS = 60 * 60 * 8
const COOKIE_NAME = "countzy_admin_session"
const CSRF_COOKIE = "countzy_admin_csrf"
const PASSWORD_ITERATIONS = 310000

function response(data, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  })
  for (const [name, value] of Object.entries(extraHeaders)) {
    if (Array.isArray(value)) value.forEach(item => headers.append(name, item))
    else headers.set(name, value)
  }
  return new Response(JSON.stringify(data), { status, headers })
}

function cookies(request) {
  const result = {}
  for (const part of (request.headers.get("Cookie") || "").split(";")) {
    const index = part.indexOf("=")
    if (index > 0) result[part.slice(0, index).trim()] = part.slice(index + 1).trim()
  }
  return result
}

function randomToken(bytes = 32) {
  const value = crypto.getRandomValues(new Uint8Array(bytes))
  return Array.from(value, byte => byte.toString(16).padStart(2, "0")).join("")
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
}

async function passwordHash(password, salt, iterations = PASSWORD_ITERATIONS) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"])
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations, hash: "SHA-256" },
    key,
    256,
  )
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, "0")).join("")
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false
  let difference = 0
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return difference === 0
}

function sameOrigin(request, url) {
  const origin = request.headers.get("Origin")
  if (!origin) return false
  try { return new URL(origin).origin === url.origin } catch { return false }
}

async function bodyJson(request, max = 8192) {
  if (!request.body) return null
  const reader = request.body.getReader()
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > max) {
        await reader.cancel()
        return null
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
  try { return JSON.parse(new TextDecoder().decode(bytes)) } catch { return null }
}

function sessionCookies(session, csrf) {
  const common = "; Path=/; Secure; SameSite=Strict; Max-Age=" + SESSION_SECONDS
  return [
    COOKIE_NAME + "=" + session + common + "; HttpOnly",
    CSRF_COOKIE + "=" + csrf + common,
  ]
}

async function authenticate(request, env) {
  const cookie = cookies(request)
  const rawToken = cookie[COOKIE_NAME]
  if (!rawToken || !/^[a-f0-9]{64}$/.test(rawToken)) return null
  const tokenHash = await sha256(rawToken)
  const session = await env.REVIEWS_DB.prepare(
    "SELECT s.id AS session_id, s.admin_user_id, s.csrf_token_hash, s.expires_at, u.username, u.display_name, u.must_change_password FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_user_id WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AND u.is_active = 1"
  ).bind(tokenHash).first()
  if (!session) return null
  const csrf = cookie[CSRF_COOKIE]
  if (!csrf || !/^[a-f0-9]{64}$/.test(csrf)) return null
  if (!safeEqual(await sha256(csrf), session.csrf_token_hash)) return null
  return { ...session, csrf }
}

async function requireMutation(request, url, env) {
  if (!sameOrigin(request, url)) return { error: response({ ok: false, message: "Origin verification failed." }, 403) }
  const session = await authenticate(request, env)
  if (!session) return { error: response({ ok: false, message: "Please sign in again." }, 401) }
  const header = request.headers.get("X-Admin-CSRF") || ""
  if (!safeEqual(header, session.csrf)) return { error: response({ ok: false, message: "Security token is invalid. Refresh and try again." }, 403) }
  return { session }
}

async function handleSetup(request, env, url) {
  if (request.method !== "POST") return response({ ok: false, message: "Method not allowed." }, 405)
  if (!env.ADMIN_SETUP_SECRET) return response({ ok: false, message: "Private setup is not configured." }, 503)
  if (!sameOrigin(request, url)) return response({ ok: false, message: "Origin verification failed." }, 403)
  if (!safeEqual(request.headers.get("X-Admin-Setup-Secret") || "", env.ADMIN_SETUP_SECRET)) {
    return response({ ok: false, message: "Setup authorization failed." }, 403)
  }
  const count = await env.REVIEWS_DB.prepare("SELECT COUNT(*) AS count FROM admin_users").first()
  if ((count?.count || 0) >= 2) return response({ ok: false, message: "The two private admin accounts are already provisioned." }, 409)
  const data = await bodyJson(request)
  const username = typeof data?.username === "string" ? data.username.trim() : ""
  const displayName = typeof data?.displayName === "string" ? data.displayName.trim() : ""
  const password = typeof data?.password === "string" ? data.password : ""
  const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : null
  const phone = typeof data?.phone === "string" ? data.phone.trim() : null
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username) || displayName.length < 2 || displayName.length > 60 || password.length < 14 || password.length > 128) {
    return response({ ok: false, message: "Username, display name, or password does not meet the security requirements." }, 400)
  }
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return response({ ok: false, message: "Email address is invalid." }, 400)
  if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) return response({ ok: false, message: "Phone must use international format, for example +923001234567." }, 400)
  const salt = randomToken(16)
  const hash = await passwordHash(password, salt)
  try {
    await env.REVIEWS_DB.prepare(
      "INSERT INTO admin_users (username, display_name, password_hash, password_salt, password_iterations, email, phone, must_change_password) VALUES (?, ?, ?, ?, ?, ?, ?, 1)"
    ).bind(username, displayName, hash, salt, PASSWORD_ITERATIONS, email, phone).run()
    return response({ ok: true, message: "Private admin account created. Sign in and change the temporary password." }, 201)
  } catch {
    return response({ ok: false, message: "Account could not be created. The username may already exist or the two-account limit was reached." }, 409)
  }
}

async function handleLogin(request, env, url) {
  if (request.method !== "POST") return response({ ok: false, message: "Method not allowed." }, 405)
  if (!sameOrigin(request, url)) return response({ ok: false, message: "Origin verification failed." }, 403)
  if (!env.REVIEW_SUBMISSION_LIMITER) return response({ ok: false, message: "Sign-in is temporarily unavailable." }, 503)
  let limited
  try { limited = await env.REVIEW_SUBMISSION_LIMITER.limit({ key: "admin-login:" + (request.headers.get("CF-Connecting-IP") || "unknown") }) }
  catch { return response({ ok: false, message: "Sign-in is temporarily unavailable." }, 503) }
  if (!limited?.success) return response({ ok: false, message: "Too many sign-in attempts. Please wait and try again." }, 429)
  const data = await bodyJson(request)
  const username = typeof data?.username === "string" ? data.username.trim() : ""
  const password = typeof data?.password === "string" ? data.password : ""
  if (!username || !password || password.length > 128) return response({ ok: false, message: "Username or password is incorrect." }, 401)
  const user = await env.REVIEWS_DB.prepare(
    "SELECT id, username, display_name, password_hash, password_salt, password_iterations, must_change_password FROM admin_users WHERE username = ? COLLATE NOCASE AND is_active = 1"
  ).bind(username).first()
  // Perform a password derivation even for unknown users to reduce timing differences.
  const candidate = await passwordHash(password, user?.password_salt || "countzy-invalid-user-salt", user?.password_iterations || PASSWORD_ITERATIONS)
  if (!user || !safeEqual(candidate, user.password_hash)) return response({ ok: false, message: "Username or password is incorrect." }, 401)
  const rawSession = randomToken()
  const csrf = randomToken()
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000).toISOString()
  await env.REVIEWS_DB.prepare(
    "INSERT INTO admin_sessions (admin_user_id, token_hash, csrf_token_hash, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)"
  ).bind(user.id, await sha256(rawSession), await sha256(csrf), expiresAt, (request.headers.get("User-Agent") || "").slice(0, 300)).run()
  await env.REVIEWS_DB.prepare("UPDATE admin_users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(user.id).run()
  return response({
    ok: true,
    admin: { username: user.username, displayName: user.display_name, mustChangePassword: Boolean(user.must_change_password) },
  }, 200, { "Set-Cookie": sessionCookies(rawSession, csrf) })
}

async function handleAdmin(request, env, url) {
  if (url.pathname === "/api/admin/setup") return handleSetup(request, env, url)
  if (url.pathname === "/api/admin/login") return handleLogin(request, env, url)
  if (url.pathname === "/api/admin/me" && request.method === "GET") {
    const session = await authenticate(request, env)
    if (!session) return response({ ok: false, message: "Not signed in." }, 401)
    return response({ ok: true, admin: { username: session.username, displayName: session.display_name, mustChangePassword: Boolean(session.must_change_password) } })
  }
  if (url.pathname === "/api/admin/logout" && request.method === "POST") {
    const guard = await requireMutation(request, url, env)
    if (guard.error) return guard.error
    await env.REVIEWS_DB.prepare("UPDATE admin_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(guard.session.session_id).run()
    return response({ ok: true }, 200, { "Set-Cookie": [
      COOKIE_NAME + "=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0",
      CSRF_COOKIE + "=; Path=/; Secure; SameSite=Strict; Max-Age=0",
    ] })
  }
  if (url.pathname === "/api/admin/change-password" && request.method === "POST") {
    const guard = await requireMutation(request, url, env)
    if (guard.error) return guard.error
    const data = await bodyJson(request)
    const currentPassword = typeof data?.currentPassword === "string" ? data.currentPassword : ""
    const newPassword = typeof data?.newPassword === "string" ? data.newPassword : ""
    if (newPassword.length < 14 || newPassword.length > 128 || newPassword === currentPassword) {
      return response({ ok: false, message: "New password must be at least 14 characters and different from the current password." }, 400)
    }
    const user = await env.REVIEWS_DB.prepare("SELECT id, password_hash, password_salt, password_iterations FROM admin_users WHERE id = ?").bind(guard.session.admin_user_id).first()
    if (!user) return response({ ok: false, message: "Admin account not found." }, 404)
    const currentHash = await passwordHash(currentPassword, user.password_salt, user.password_iterations)
    if (!safeEqual(currentHash, user.password_hash)) return response({ ok: false, message: "Current password is incorrect." }, 401)
    const salt = randomToken(16)
    const hash = await passwordHash(newPassword, salt)
    await env.REVIEWS_DB.prepare("UPDATE admin_users SET password_hash = ?, password_salt = ?, password_iterations = ?, must_change_password = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(hash, salt, PASSWORD_ITERATIONS, user.id).run()
    await env.REVIEWS_DB.prepare("INSERT INTO admin_audit_log (admin_user_id, action) VALUES (?, 'password_changed')").bind(user.id).run()
    return response({ ok: true, message: "Password changed successfully." })
  }
  const reviewMatch = url.pathname.match(/^\/api\/admin\/reviews(?:\/(\d+))?$/)
  if (reviewMatch && request.method === "GET" && !reviewMatch[1]) {
    const session = await authenticate(request, env)
    if (!session) return response({ ok: false, message: "Not signed in." }, 401)
    if (session.must_change_password) return response({ ok: false, code: "PASSWORD_CHANGE_REQUIRED", message: "Change your temporary password before managing reviews." }, 403)
    const status = url.searchParams.get("status") || "pending"
    if (!["pending", "approved", "rejected"].includes(status)) return response({ ok: false, message: "Invalid review status." }, 400)
    const rows = await env.REVIEWS_DB.prepare(
      "SELECT id, rating, category, message, display_name, status, created_at FROM reviews WHERE status = ? ORDER BY created_at DESC LIMIT 100"
    ).bind(status).all()
    return response({ ok: true, reviews: rows.results || [] })
  }
  if (reviewMatch && reviewMatch[1] && request.method === "PATCH") {
    const guard = await requireMutation(request, url, env)
    if (guard.error) return guard.error
    if (guard.session.must_change_password) return response({ ok: false, code: "PASSWORD_CHANGE_REQUIRED" }, 403)
    const data = await bodyJson(request)
    if (!["approved", "rejected"].includes(data?.status)) return response({ ok: false, message: "Choose approved or rejected." }, 400)
    const id = Number(reviewMatch[1])
    const result = await env.REVIEWS_DB.prepare(
      "UPDATE reviews SET status = ?, moderated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
    ).bind(data.status, id).run()
    if (!result.meta?.changes) return response({ ok: false, message: "Review not found." }, 404)
    await env.REVIEWS_DB.prepare("INSERT INTO admin_audit_log (admin_user_id, action, target_type, target_id) VALUES (?, ?, 'review', ?)").bind(guard.session.admin_user_id, "review_" + data.status, String(id)).run()
    return response({ ok: true, message: "Review status updated." })
  }
  if (reviewMatch && reviewMatch[1] && request.method === "DELETE") {
    const guard = await requireMutation(request, url, env)
    if (guard.error) return guard.error
    if (guard.session.must_change_password) return response({ ok: false, code: "PASSWORD_CHANGE_REQUIRED" }, 403)
    const id = Number(reviewMatch[1])
    const result = await env.REVIEWS_DB.prepare("DELETE FROM reviews WHERE id = ?").bind(id).run()
    if (!result.meta?.changes) return response({ ok: false, message: "Review not found." }, 404)
    await env.REVIEWS_DB.prepare("INSERT INTO admin_audit_log (admin_user_id, action, target_type, target_id) VALUES (?, 'review_deleted', 'review', ?)").bind(guard.session.admin_user_id, String(id)).run()
    return response({ ok: true, message: "Review deleted." })
  }
  return response({ ok: false, message: "Admin endpoint not found." }, 404)
}

export { handleAdmin }
