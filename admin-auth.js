const SESSION_SECONDS = 60 * 60 * 8
const COOKIE_NAME = "countzy_admin_session"
const CSRF_COOKIE = "countzy_admin_csrf"
const PASSWORD_ITERATIONS = 600000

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
    "SELECT s.id AS session_id, s.admin_user_id, s.csrf_token_hash, s.expires_at, s.last_seen_at, u.username, u.display_name, u.must_change_password, u.email, u.phone, u.email_verified_at, u.phone_verified_at FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_user_id WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AND s.last_seen_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 minutes') AND u.is_active = 1"
  ).bind(tokenHash).first()
  if (!session) return null
  const csrf = cookie[CSRF_COOKIE]
  if (!csrf || !/^[a-f0-9]{64}$/.test(csrf)) return null
  if (!safeEqual(await sha256(csrf), session.csrf_token_hash)) return null

  return { ...session, csrf }
}

async function refreshSession(env, session) {
  // Refresh only after the request has passed its CSRF checks.
  // The conditional update prevents an expired idle session from being revived.
  const refreshed = await env.REVIEWS_DB.prepare(
    "UPDATE admin_sessions SET last_seen_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND revoked_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AND last_seen_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 minutes') AND EXISTS (SELECT 1 FROM admin_users WHERE id = ? AND is_active = 1)"
  ).bind(session.session_id, session.admin_user_id).run()
  return Boolean(refreshed.meta?.changes)
}

async function requireMutation(request, url, env) {
  if (!sameOrigin(request, url)) return { error: response({ ok: false, message: "Origin verification failed." }, 403) }
  const session = await authenticate(request, env)
  if (!session) return { error: response({ ok: false, message: "Please sign in again." }, 401) }
  const header = request.headers.get("X-Admin-CSRF") || ""
  if (!safeEqual(header, session.csrf)) return { error: response({ ok: false, message: "Security token is invalid. Refresh and try again." }, 403) }
  if (!await refreshSession(env, session)) return { error: response({ ok: false, message: "Please sign in again." }, 401) }
  return { session }
}

async function handleSetup(request, env, url) {
  if (request.method !== "POST") return response({ ok: false, message: "Method not allowed." }, 405)
  if (!env.ADMIN_SETUP_SECRET || env.ADMIN_SETUP_SECRET.length < 32) return response({ ok: false, message: "Private setup is not securely configured." }, 503)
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

  let verifiedCredentials = user
  // Upgrade older password hashes after a successful login. The conditional
  // update prevents a concurrent password change from being overwritten.
  if (user.password_iterations < PASSWORD_ITERATIONS) {
    const upgradedSalt = randomToken(16)
    const upgradedHash = await passwordHash(password, upgradedSalt, PASSWORD_ITERATIONS)
    const upgraded = await env.REVIEWS_DB.prepare(
      "UPDATE admin_users SET password_hash = ?, password_salt = ?, password_iterations = ? WHERE id = ? AND is_active = 1 AND password_hash = ? AND password_salt = ? AND password_iterations = ?"
    ).bind(upgradedHash, upgradedSalt, PASSWORD_ITERATIONS, user.id, user.password_hash, user.password_salt, user.password_iterations).run()

    if (!upgraded.meta?.changes) {
      // Another login may have upgraded the same password first. Re-check
      // against the current record; never issue a session for a stale password.
      const latest = await env.REVIEWS_DB.prepare(
        "SELECT password_hash, password_salt, password_iterations FROM admin_users WHERE id = ? AND is_active = 1"
      ).bind(user.id).first()
      if (!latest) return response({ ok: false, message: "Username or password is incorrect." }, 401)
      const latestCandidate = await passwordHash(password, latest.password_salt, latest.password_iterations)
      if (!safeEqual(latestCandidate, latest.password_hash)) {
        return response({ ok: false, message: "Username or password is incorrect." }, 401)
      }
      verifiedCredentials = latest
    } else {
      verifiedCredentials = { ...user, password_hash: upgradedHash, password_salt: upgradedSalt, password_iterations: PASSWORD_ITERATIONS }
    }
  }

  const rawSession = randomToken()
  const csrf = randomToken()
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000).toISOString()
  // Create the session only if the verified credentials are still current.
  const inserted = await env.REVIEWS_DB.prepare(
    "INSERT INTO admin_sessions (admin_user_id, token_hash, csrf_token_hash, expires_at, user_agent) SELECT id, ?, ?, ?, ? FROM admin_users WHERE id = ? AND is_active = 1 AND password_hash = ? AND password_salt = ? AND password_iterations = ?"
  ).bind(await sha256(rawSession), await sha256(csrf), expiresAt, (request.headers.get("User-Agent") || "").slice(0, 300), user.id, verifiedCredentials.password_hash, verifiedCredentials.password_salt, verifiedCredentials.password_iterations).run()
  if (!inserted.meta?.changes) return response({ ok: false, message: "Username or password is incorrect." }, 401)
  await env.REVIEWS_DB.prepare("UPDATE admin_users SET last_login_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(user.id).run()
  return response({
    ok: true,
    admin: { username: user.username, displayName: user.display_name, mustChangePassword: Boolean(user.must_change_password) },
  }, 200, { "Set-Cookie": sessionCookies(rawSession, csrf) })
}


function validDestination(channel, destination) {
  return channel === "email" && destination.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)
}

async function recoveryHash(env, id, code) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.ADMIN_RECOVERY_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(String(id) + ":" + code))
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("")
}

function makeOtp() {
  const bytes = crypto.getRandomValues(new Uint32Array(1))
  return String(bytes[0] % 1000000).padStart(6, "0")
}

async function sendRecoveryCode(env, destination, code) {
  if (!env.RESEND_API_KEY || !env.ADMIN_RECOVERY_FROM) throw new Error("Email delivery is not configured.")
  const result = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.ADMIN_RECOVERY_FROM,
      to: [destination],
      subject: "Your Countzy admin verification code",
      text: "Your Countzy security code is " + code + ". It expires in 5 minutes. If you did not request this, ignore this email.",
    }),
  })
  if (!result.ok) throw new Error("Email delivery failed.")
}

async function recoveryLimit(request, env, purpose) {
  if (!env.REVIEW_SUBMISSION_LIMITER) return false
  try {
    const ip = request.headers.get("CF-Connecting-IP") || "unknown"
    const result = await env.REVIEW_SUBMISSION_LIMITER.limit({ key: "admin-" + purpose + ":" + ip })
    return Boolean(result?.success)
  } catch { return false }
}

async function createRecoveryCode(env, adminId, channel, destination, purpose) {
  if (!env.ADMIN_RECOVERY_SECRET || env.ADMIN_RECOVERY_SECRET.length < 32) throw new Error("Recovery security is not configured.")
  const code = makeOtp()
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()
  // Enforce the per-account request cap inside the INSERT to prevent concurrent requests bypassing it.
  const inserted = await env.REVIEWS_DB.prepare(
    "INSERT INTO admin_password_resets (admin_user_id, channel, otp_hash, expires_at, purpose, destination) SELECT ?, ?, 'pending', ?, ?, ? WHERE (SELECT COUNT(*) FROM admin_password_resets WHERE admin_user_id = ? AND purpose = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 minutes')) < 3"
  ).bind(adminId, channel, expiresAt, purpose, destination, adminId, purpose).run()
  const id = inserted.meta?.last_row_id
  if (!inserted.meta?.changes || !id) throw new Error("Too many codes requested for this account. Please wait and try again.")
  const hash = await recoveryHash(env, id, code)
  await env.REVIEWS_DB.prepare("UPDATE admin_password_resets SET otp_hash = ? WHERE id = ?").bind(hash, id).run()
  try {
    await sendRecoveryCode(env, destination, code)
  } catch (error) {
    await env.REVIEWS_DB.prepare("UPDATE admin_password_resets SET consumed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(id).run()
    throw error
  }
}

async function handleContactStart(request, env, url) {
  if (request.method !== "POST") return response({ ok: false, message: "Method not allowed." }, 405)
  const guard = await requireMutation(request, url, env)
  if (guard.error) return guard.error
  if (guard.session.must_change_password) return response({ ok: false, message: "Change your password first." }, 403)
  if (!await recoveryLimit(request, env, "contact-verify")) return response({ ok: false, message: "Too many verification requests. Please wait and try again." }, 429)
  const data = await bodyJson(request)
  const channel = data?.channel
  const destination = typeof data?.destination === "string" ? data.destination.trim() : ""
  if (channel !== "email" || !validDestination(channel, destination)) return response({ ok: false, message: "Enter a valid email address." }, 400)
  try {
    await createRecoveryCode(env, guard.session.admin_user_id, channel, destination, "contact_verify")
    return response({ ok: true, message: "Verification code sent. It expires in 5 minutes." })
  } catch {
    return response({ ok: false, message: "Code could not be sent. Check the delivery configuration and try again." }, 503)
  }
}

async function handleContactVerify(request, env, url) {
  if (request.method !== "POST") return response({ ok: false, message: "Method not allowed." }, 405)
  const guard = await requireMutation(request, url, env)
  if (guard.error) return guard.error
  if (guard.session.must_change_password) return response({ ok: false, message: "Change your password first." }, 403)
  if (!await recoveryLimit(request, env, "contact-verify-code")) return response({ ok: false, message: "Too many attempts. Please wait and try again." }, 429)
  const data = await bodyJson(request)
  const channel = data?.channel
  const destination = typeof data?.destination === "string" ? data.destination.trim() : ""
  const code = typeof data?.code === "string" ? data.code.trim() : ""
  if (channel !== "email" || !validDestination(channel, destination) || !/^\d{6}$/.test(code)) return response({ ok: false, message: "Verification details are invalid." }, 400)
  // Only the newest contact-verification code for this account is valid,
  // even when a newer code was sent to a different destination or was consumed.
  const reset = await env.REVIEWS_DB.prepare(
    "SELECT id, otp_hash, attempts, destination FROM admin_password_resets WHERE admin_user_id = ? AND channel = ? AND purpose = 'contact_verify' AND id = (SELECT MAX(id) FROM admin_password_resets WHERE admin_user_id = ? AND channel = ? AND purpose = 'contact_verify') AND consumed_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
  ).bind(guard.session.admin_user_id, channel, guard.session.admin_user_id, channel).first()
  if (!reset || reset.destination !== destination || reset.attempts >= 5) return response({ ok: false, message: "Code is invalid or expired. Request a new one." }, 400)
  const candidate = await recoveryHash(env, reset.id, code)
  if (!safeEqual(candidate, reset.otp_hash)) {
    await env.REVIEWS_DB.prepare(
      "UPDATE admin_password_resets SET attempts = attempts + 1 WHERE id = ? AND consumed_at IS NULL AND attempts < 5 AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
    ).bind(reset.id).run()
    return response({ ok: false, message: "Code is incorrect." }, 400)
  }
  const consumed = await env.REVIEWS_DB.prepare(
    "UPDATE admin_password_resets SET consumed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND destination = ? AND consumed_at IS NULL AND attempts < 5 AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AND NOT EXISTS (SELECT 1 FROM admin_password_resets newer WHERE newer.admin_user_id = ? AND newer.channel = ? AND newer.purpose = 'contact_verify' AND newer.id > ?)"
  ).bind(reset.id, destination, guard.session.admin_user_id, channel, reset.id).run()
  if (!consumed.meta?.changes) return response({ ok: false, message: "Code is invalid or expired. Request a new one." }, 400)
  await env.REVIEWS_DB.prepare("UPDATE admin_users SET email = ?, email_verified_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
    .bind(destination, guard.session.admin_user_id).run()
  await env.REVIEWS_DB.prepare("UPDATE admin_password_resets SET consumed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE admin_user_id = ? AND purpose = 'password_reset' AND consumed_at IS NULL").bind(guard.session.admin_user_id).run()
  await env.REVIEWS_DB.prepare("INSERT INTO admin_audit_log (admin_user_id, action) VALUES (?, ?)")
    .bind(guard.session.admin_user_id, channel + "_verified").run()
  return response({ ok: true, message: "Email verified successfully." })
}

async function handleRecoveryStart(request, env, url) {
  if (request.method !== "POST") return response({ ok: false, message: "Method not allowed." }, 405)
  if (!sameOrigin(request, url)) return response({ ok: false, message: "Origin verification failed." }, 403)
  if (!await recoveryLimit(request, env, "password-reset")) return response({ ok: false, message: "Too many recovery requests. Please wait and try again." }, 429)
  if (!env.ADMIN_RECOVERY_SECRET || env.ADMIN_RECOVERY_SECRET.length < 32) return response({ ok: false, message: "Password recovery is not configured yet." }, 503)
  const data = await bodyJson(request)
  const username = typeof data?.username === "string" ? data.username.trim() : ""
  const channel = data?.channel
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username) || channel !== "email") return response({ ok: false, message: "If the account and verified email exist, a code will be sent." })
  const user = await env.REVIEWS_DB.prepare("SELECT id, email, email_verified_at FROM admin_users WHERE username = ? COLLATE NOCASE AND is_active = 1").bind(username).first()
  const destination = user?.email_verified_at ? user.email : null
  if (destination) {
    try { await createRecoveryCode(env, user.id, channel, destination, "password_reset") }
    catch { /* Keep the response generic to avoid account/contact discovery. */ }
  }
  return response({ ok: true, message: "If the account has a verified contact for this method, a code has been sent." })
}

async function handleRecoveryComplete(request, env, url) {
  if (request.method !== "POST") return response({ ok: false, message: "Method not allowed." }, 405)
  if (!sameOrigin(request, url)) return response({ ok: false, message: "Origin verification failed." }, 403)
  if (!await recoveryLimit(request, env, "password-reset-verify")) return response({ ok: false, message: "Too many attempts. Please wait and try again." }, 429)
  if (!env.ADMIN_RECOVERY_SECRET) return response({ ok: false, message: "Password recovery is not configured yet." }, 503)
  const data = await bodyJson(request)
  const username = typeof data?.username === "string" ? data.username.trim() : ""
  const channel = data?.channel
  const code = typeof data?.code === "string" ? data.code.trim() : ""
  const newPassword = typeof data?.newPassword === "string" ? data.newPassword : ""
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username) || channel !== "email" || !/^\d{6}$/.test(code) || newPassword.length < 14 || newPassword.length > 128) {
    return response({ ok: false, message: "Account, code or new password is invalid." }, 400)
  }
  const user = await env.REVIEWS_DB.prepare("SELECT id, email_verified_at, password_hash, password_salt, password_iterations FROM admin_users WHERE username = ? COLLATE NOCASE AND is_active = 1").bind(username).first()
  if (!user || !user.email_verified_at) return response({ ok: false, message: "Code is invalid or expired." }, 400)
  const reset = await env.REVIEWS_DB.prepare(
    "SELECT id, otp_hash, attempts FROM admin_password_resets WHERE admin_user_id = ? AND channel = ? AND purpose = 'password_reset' AND consumed_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ORDER BY id DESC LIMIT 1"
  ).bind(user.id, channel).first()
  if (!reset || reset.attempts >= 5) return response({ ok: false, message: "Code is invalid or expired." }, 400)
  const candidate = await recoveryHash(env, reset.id, code)
  if (!safeEqual(candidate, reset.otp_hash)) {
    await env.REVIEWS_DB.prepare(
      "UPDATE admin_password_resets SET attempts = attempts + 1 WHERE id = ? AND consumed_at IS NULL AND attempts < 5 AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
    ).bind(reset.id).run()
    return response({ ok: false, message: "Code is incorrect." }, 400)
  }
  const salt = randomToken(16)
  const hash = await passwordHash(newPassword, salt)
  // D1 executes batch statements in one transaction. The final write requires
  // the selected OTP to remain the newest issued password-reset code. A unique
  // new salt gates the remaining writes, so stale credentials or OTPs do nothing.
  const results = await env.REVIEWS_DB.batch([
    env.REVIEWS_DB.prepare("UPDATE admin_users SET password_hash = ?, password_salt = ?, password_iterations = ?, must_change_password = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND password_hash = ? AND password_salt = ? AND password_iterations = ? AND is_active = 1 AND EXISTS (SELECT 1 FROM admin_password_resets WHERE id = ? AND admin_user_id = ? AND purpose = 'password_reset' AND destination = (SELECT email FROM admin_users WHERE id = ? AND email_verified_at IS NOT NULL) AND consumed_at IS NULL AND attempts < 5 AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) AND NOT EXISTS (SELECT 1 FROM admin_password_resets newer WHERE newer.admin_user_id = ? AND newer.purpose = 'password_reset' AND newer.id > ?)")
      .bind(hash, salt, PASSWORD_ITERATIONS, user.id, user.password_hash, user.password_salt, user.password_iterations, reset.id, user.id, user.id, user.id, reset.id),
    env.REVIEWS_DB.prepare("UPDATE admin_password_resets SET consumed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE admin_user_id = ? AND purpose = 'password_reset' AND consumed_at IS NULL AND EXISTS (SELECT 1 FROM admin_users WHERE id = ? AND password_salt = ?)")
      .bind(user.id, user.id, salt),
    env.REVIEWS_DB.prepare("UPDATE admin_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE admin_user_id = ? AND revoked_at IS NULL AND EXISTS (SELECT 1 FROM admin_users WHERE id = ? AND password_salt = ?)")
      .bind(user.id, user.id, salt),
    env.REVIEWS_DB.prepare("INSERT INTO admin_audit_log (admin_user_id, action) SELECT id, 'password_reset' FROM admin_users WHERE id = ? AND password_salt = ?")
      .bind(user.id, salt),
  ])
  if (!results[0].meta?.changes) return response({ ok: false, message: "Password or code changed during recovery. Request a new code and try again." }, 409)
  return response({ ok: true, message: "Password reset successfully. Please sign in with your new password." })
}

async function handleAdmin(request, env, url) {
  if (url.pathname === "/api/admin/contact/start") return handleContactStart(request, env, url)
  if (url.pathname === "/api/admin/contact/verify") return handleContactVerify(request, env, url)
  if (url.pathname === "/api/admin/recovery/start") return handleRecoveryStart(request, env, url)
  if (url.pathname === "/api/admin/recovery/complete") return handleRecoveryComplete(request, env, url)
  if (url.pathname === "/api/admin/setup") return handleSetup(request, env, url)
  if (url.pathname === "/api/admin/login") return handleLogin(request, env, url)
  if (url.pathname === "/api/admin/me" && request.method === "GET") {
    const session = await authenticate(request, env)
    if (!session || !await refreshSession(env, session)) return response({ ok: false, message: "Not signed in." }, 401)
    return response({ ok: true, admin: { username: session.username, displayName: session.display_name, mustChangePassword: Boolean(session.must_change_password), emailVerified: Boolean(session.email_verified_at), email: session.email || "" } })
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
    // Keep the current session active; commit the password, other-session revocation and audit together.
    const results = await env.REVIEWS_DB.batch([
      env.REVIEWS_DB.prepare("UPDATE admin_users SET password_hash = ?, password_salt = ?, password_iterations = ?, must_change_password = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND is_active = 1 AND password_hash = ? AND password_salt = ? AND password_iterations = ? AND EXISTS (SELECT 1 FROM admin_sessions WHERE id = ? AND admin_user_id = ? AND revoked_at IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))").bind(hash, salt, PASSWORD_ITERATIONS, user.id, user.password_hash, user.password_salt, user.password_iterations, guard.session.session_id, user.id),
      env.REVIEWS_DB.prepare("UPDATE admin_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE admin_user_id = ? AND id != ? AND revoked_at IS NULL AND EXISTS (SELECT 1 FROM admin_users WHERE id = ? AND password_salt = ?)").bind(user.id, guard.session.session_id, user.id, salt),
      env.REVIEWS_DB.prepare("UPDATE admin_password_resets SET consumed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE admin_user_id = ? AND purpose = 'password_reset' AND consumed_at IS NULL AND EXISTS (SELECT 1 FROM admin_users WHERE id = ? AND password_salt = ?)").bind(user.id, user.id, salt),
      env.REVIEWS_DB.prepare("INSERT INTO admin_audit_log (admin_user_id, action) SELECT id, 'password_changed' FROM admin_users WHERE id = ? AND password_salt = ?").bind(user.id, salt),
    ])
    if (!results[0].meta?.changes) return response({ ok: false, message: "Password changed or session expired. Please sign in again." }, 409)
    return response({ ok: true, message: "Password changed successfully. Other devices have been signed out." })
  }
  const reviewMatch = url.pathname.match(/^\/api\/admin\/reviews(?:\/(\d+))?$/)
  if (reviewMatch && request.method === "GET" && !reviewMatch[1]) {
    const session = await authenticate(request, env)
    if (!session || !await refreshSession(env, session)) return response({ ok: false, message: "Not signed in." }, 401)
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
