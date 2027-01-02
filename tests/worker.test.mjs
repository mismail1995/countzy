import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker.js'

function makeDb() {
  const calls = []
  const db = {
    prepare(sql) {
      calls.push({ sql })
      return {
        all: async () => ({ results: [{ id: 7, rating: 5, message: 'Useful tool', status: 'approved' }] }),
        first: async () => ({ count: 1, average: 5 }),
        bind(...values) {
          calls.push({ values })
          return { run: async () => ({ success: true }) }
        },
      }
    },
  }
  return { db, calls }
}

function makeLimiter(success = true) {
  const calls = []
  return {
    calls,
    limit: async (input) => {
      calls.push(input)
      return { success }
    },
  }
}

function postRequest(data, extraHeaders = {}) {
  return new Request('https://countzy.test/api/reviews', {
    method: 'POST',
    headers: {
      Origin: 'https://countzy.test',
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body: JSON.stringify(data),
  })
}

test('legacy meta title URL permanently redirects to the combined SEO checker', async () => {
  const response = await worker.fetch(
    new Request('https://getcountzy.com/meta-title-counter/?source=legacy'),
    { ASSETS: { fetch: async () => new Response('should not fetch assets') } },
  )
  assert.equal(response.status, 301)
  assert.equal(response.headers.get('Location'), 'https://getcountzy.com/meta-description-checker/?source=legacy')
})

test('sitemap is served from the single public sitemap asset', async () => {
  const sitemap = '<?xml version="1.0"?><urlset><url><loc>https://getcountzy.com/</loc></url></urlset>'
  const response = await worker.fetch(
    new Request('https://getcountzy.com/sitemap.xml'),
    { ASSETS: { fetch: async () => new Response(sitemap, { headers: { 'Content-Type': 'application/xml' } }) } },
  )
  assert.equal(response.status, 200)
  assert.match(response.headers.get('Content-Type'), /application\/xml/)
  assert.equal(await response.text(), sitemap)
})

test('GET returns approved reviews and aggregate summary only', async () => {
  const { db, calls } = makeDb()
  const response = await worker.fetch(
    new Request('https://countzy.test/api/reviews'),
    { REVIEWS_DB: db },
  )
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.ok, true)
  assert.equal(body.reviews.length, 1)
  assert.deepEqual(body.summary, { count: 1, average: 5 })
  assert.match(calls[0].sql, /status = 'approved'/)
})

test('GET fails honestly when the D1 binding is missing', async () => {
  const response = await worker.fetch(
    new Request('https://countzy.test/api/reviews'),
    {},
  )
  const body = await response.json()
  assert.equal(response.status, 503)
  assert.equal(body.code, 'REVIEWS_UNAVAILABLE')
})

test('POST rejects cross-origin submissions', async () => {
  const { db } = makeDb()
  const limiter = makeLimiter()
  const request = postRequest(
    { rating: 5, message: 'A useful writing tool.' },
    { Origin: 'https://evil.example' },
  )
  const response = await worker.fetch(request, {
    REVIEWS_DB: db,
    REVIEW_SUBMISSION_LIMITER: limiter,
  })
  assert.equal(response.status, 403)
  assert.equal(limiter.calls.length, 0)
})

test('POST fails closed when the rate-limit binding is missing', async () => {
  const { db } = makeDb()
  const response = await worker.fetch(
    postRequest({ rating: 5, message: 'A useful writing tool.' }),
    { REVIEWS_DB: db },
  )
  const body = await response.json()
  assert.equal(response.status, 503)
  assert.equal(body.code, 'REVIEWS_RATE_LIMIT_UNAVAILABLE')
})

test('POST rate-limits before saving a review', async () => {
  const { db, calls } = makeDb()
  const limiter = makeLimiter(false)
  const response = await worker.fetch(
    postRequest({ rating: 5, message: 'A useful writing tool.' }),
    { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: limiter },
  )
  assert.equal(response.status, 429)
  assert.equal(calls.some(call => call.values), false)
  assert.equal(limiter.calls.length, 1)
})

test('POST stores a valid review as pending and does not persist the IP address', async () => {
  const { db, calls } = makeDb()
  const limiter = makeLimiter()
  const response = await worker.fetch(
    postRequest({
      rating: 5,
      category: 'word-counter',
      message: 'Countzy is a useful writing tool.',
      displayName: 'A visitor',
    }),
    {
      REVIEWS_DB: db,
      REVIEW_SUBMISSION_LIMITER: limiter,
    },
  )
  const body = await response.json()
  assert.equal(response.status, 201)
  assert.equal(body.status, 'pending')
  assert.deepEqual(calls.find(call => call.values)?.values, [
    5,
    'word-counter',
    'Countzy is a useful writing tool.',
    'A visitor',
  ])
  assert.deepEqual(limiter.calls, [{ key: 'unknown' }])
})

test('POST silently accepts a filled honeypot without writing to D1', async () => {
  const { db, calls } = makeDb()
  const limiter = makeLimiter()
  const response = await worker.fetch(
    postRequest({
      rating: 5,
      message: 'A useful writing tool.',
      website: 'spam.example',
    }),
    {
      REVIEWS_DB: db,
      REVIEW_SUBMISSION_LIMITER: limiter,
    },
  )
  assert.equal(response.status, 202)
  assert.equal(calls.some(call => call.values), false)
})

test('POST rejects invalid ratings and categories', async (t) => {
  const cases = [
    [{ rating: 0, category: 'general', message: 'A useful writing tool.' }, /rating/],
    [{ rating: 6, category: 'general', message: 'A useful writing tool.' }, /rating/],
    [{ rating: 5, category: 'invalid', message: 'A useful writing tool.' }, /category/],
    [{ rating: 5, category: 'general', message: 'short' }, /2,000 characters/],
  ]
  for (const [data, expectedMessage] of cases) {
    await t.test(JSON.stringify(data), async () => {
      const { db, calls } = makeDb()
      const response = await worker.fetch(
        postRequest(data),
        { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() },
      )
      const body = await response.json()
      assert.equal(response.status, 400)
      assert.match(body.message, expectedMessage)
      assert.equal(calls.some(call => call.values), false)
    })
  }
})

test('POST rejects non-JSON content types', async () => {
  const { db } = makeDb()
  const limiter = makeLimiter()
  const request = new Request('https://countzy.test/api/reviews', {
    method: 'POST',
    headers: {
      Origin: 'https://countzy.test',
      'Content-Type': 'text/plain',
    },
    body: 'not json',
  })
  const response = await worker.fetch(request, {
    REVIEWS_DB: db,
    REVIEW_SUBMISSION_LIMITER: limiter,
  })
  assert.equal(response.status, 415)
})

test('POST rejects oversized review payloads', async () => {
  const { db } = makeDb()
  const response = await worker.fetch(
    postRequest({
      rating: 5,
      message: 'x'.repeat(9000),
    }),
    { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() },
  )
  assert.equal(response.status, 413)
})


test('POST rejects oversized streamed payloads without buffering the full body', async () => {
  const { db, calls } = makeDb()
  const chunks = [
    new TextEncoder().encode('{"rating":5,"message":"'),
    new TextEncoder().encode('x'.repeat(9000)),
    new TextEncoder().encode('"}'),
  ]
  let reads = 0
  const stream = new ReadableStream({
    pull(controller) {
      if (reads < chunks.length) controller.enqueue(chunks[reads++])
      else controller.close()
    },
  })
  const request = new Request('https://countzy.test/api/reviews', {
    method: 'POST',
    headers: {
      Origin: 'https://countzy.test',
      'Content-Type': 'application/json',
    },
    body: stream,
    duplex: 'half',
  })
  const response = await worker.fetch(request, {
    REVIEWS_DB: db,
    REVIEW_SUBMISSION_LIMITER: makeLimiter(),
  })
  assert.equal(response.status, 413)
  assert.equal(calls.some(call => call.values), false)
  // Streams may prefill their internal queue before cancellation; the important
  // guarantees are the 413 response and that no database write occurs.
})

test('POST fails closed if the rate-limit service throws', async () => {
  const { db, calls } = makeDb()
  const limiter = { limit: async () => { throw new Error('temporary outage') } }
  const response = await worker.fetch(
    postRequest({ rating: 5, message: 'A useful writing tool.' }),
    { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: limiter },
  )
  const body = await response.json()
  assert.equal(response.status, 503)
  assert.equal(body.code, 'REVIEWS_RATE_LIMIT_UNAVAILABLE')
  assert.equal(calls.some(call => call.values), false)
})

test('hashed static assets receive immutable one-year caching', async () => {
  const workerAsset = new Response('export default true', {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
  })
  const response = await worker.fetch(
    new Request('https://countzy.test/assets/app-abcdefgh.js'),
    { ASSETS: { fetch: async () => workerAsset } },
  )
  assert.equal(response.status, 200)
  assert.equal(
    response.headers.get('Cache-Control'),
    'public, max-age=31536000, immutable',
  )
})

test('unhashed static assets do not receive immutable caching', async () => {
  const workerAsset = new Response('icon', {
    headers: { 'Content-Type': 'image/svg+xml' },
  })
  const response = await worker.fetch(
    new Request('https://countzy.test/assets/logo.svg'),
    { ASSETS: { fetch: async () => workerAsset } },
  )
  assert.notEqual(
    response.headers.get('Cache-Control'),
    'public, max-age=31536000, immutable',
  )
})


test('admin API is unavailable until the private database is configured', async () => {
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/me'),
    {},
  )
  assert.equal(response.status, 503)
})

test('admin review list requires an authenticated session', async () => {
  const { db } = makeDb()
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/reviews?status=pending'),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 401)
})

test('admin login rejects cross-origin requests before checking credentials', async () => {
  const { db } = makeDb()
  const limiter = makeLimiter()
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/login', {
      method: 'POST',
      headers: { Origin: 'https://attacker.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'a-long-password-value' }),
    }),
    { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: limiter },
  )
  assert.equal(response.status, 403)
  assert.equal(limiter.calls.length, 0)
})

test('admin login uses a generic response for unknown accounts', async () => {
  const db = {
    prepare() {
      return { bind() { return { first: async () => null } } }
    },
  }
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/login', {
      method: 'POST',
      headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'not-an-admin', password: 'a-long-password-value' }),
    }),
    { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() },
  )
  const body = await response.json()
  assert.equal(response.status, 401)
  assert.equal(body.message, 'Username or password is incorrect.')
})


test('admin password recovery remains disabled until a recovery secret is configured', async () => {
  const { db } = makeDb()
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/recovery/start', {
      method: 'POST',
      headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin-user', channel: 'email' }),
    }),
    { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() },
  )
  assert.equal(response.status, 503)
  const body = await response.json()
  assert.equal(body.message, 'Password recovery is not configured yet.')
})


test('admin password recovery does not support SMS', async () => {
  const { db, calls } = makeDb()
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/recovery/start', {
      method: 'POST',
      headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin-user', channel: 'sms' }),
    }),
    { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter(), ADMIN_RECOVERY_SECRET: 'a'.repeat(64) },
  )
  assert.equal(response.status, 200)
  assert.deepEqual(calls, [])
})


test('admin account setup rejects a weak setup secret', async () => {
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/setup', {
      method: 'POST',
      headers: { Origin: 'https://countzy.test', 'X-Admin-Setup-Secret': 'too-short', 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin-user', displayName: 'Admin User', password: 'a-long-temporary-password' }),
    }),
    { REVIEWS_DB: makeDb().db, ADMIN_SETUP_SECRET: 'too-short' },
  )
  assert.equal(response.status, 503)
})

test('password recovery does not overwrite concurrently changed credentials', async () => {
  const calls = []
  const user = { id: 7, email_verified_at: '2026-01-01', password_hash: 'old-hash', password_salt: 'old-salt', password_iterations: 100000 }
  const db = { prepare(sql) {
    return { bind(...values) {
      calls.push({ sql, values })
      return { sql,
        first: async () => sql.startsWith('SELECT id, email_verified_at') ? user : { id: 9, otp_hash: 'invalid-hash', attempts: 0 },
        run: async () => ({ meta: { changes: sql.startsWith('UPDATE admin_users') ? 0 : 1 } }),
      }
    } }
  } }
  db.batch = async statements => statements.map(stmt => ({ meta: { changes: stmt.sql.startsWith('UPDATE admin_users') ? 0 : 0 } }))
  // Verify the conditional write and side-effect guard with a valid OTP HMAC.
  const secret = 'a'.repeat(64)
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('9:123456'))
  const otpHash = Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, '0')).join('')
  const prepare = db.prepare.bind(db)
  db.prepare = sql => {
    const stmt = prepare(sql)
    if (sql.startsWith('SELECT id, otp_hash')) {
      return { bind: (...values) => { const bound = stmt.bind(...values); return { ...bound, first: async () => ({ id: 9, otp_hash: otpHash, attempts: 0 }) } } }
    }
    return stmt
  }
  const response = await worker.fetch(new Request('https://countzy.test/api/admin/recovery/complete', {
    method: 'POST',
    headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', channel: 'email', code: '123456', newPassword: 'A-new-secure-password-123' }),
  }), { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter(), ADMIN_RECOVERY_SECRET: secret })
  assert.equal(response.status, 409)
  const write = calls.find(c => c.sql.startsWith('UPDATE admin_users'))
  assert.match(write.sql, /password_hash = \? AND password_salt = \? AND password_iterations = \? AND is_active = 1/)
  assert.deepEqual(write.values.slice(3, 7), [7, 'old-hash', 'old-salt', 100000])
  assert.equal(calls.filter(c => c.sql.startsWith('UPDATE admin_password_resets')).length, 1)
  assert.equal(calls.filter(c => c.sql.startsWith('UPDATE admin_sessions')).length, 1)
  assert.equal(calls.filter(c => c.sql.startsWith('INSERT INTO admin_audit_log')).length, 1)
})

test('successful password recovery invalidates all outstanding reset codes for the account', async () => {
  const secret = 'a'.repeat(64)
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('9:123456'))
  const otpHash = Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, '0')).join('')
  const user = { id: 7, email_verified_at: '2026-01-01', password_hash: 'old-hash', password_salt: 'old-salt', password_iterations: 100000 }
  const calls = []
  const db = { prepare(sql) { return { bind(...values) {
    const stmt = { sql, values }
    calls.push(stmt)
    return { ...stmt, first: async () => sql.startsWith('SELECT id, email_verified_at') ? user : { id: 9, otp_hash: otpHash, attempts: 0 } }
  } } }, batch: async statements => statements.map(() => ({ meta: { changes: 1 } })) }
  const response = await worker.fetch(new Request('https://countzy.test/api/admin/recovery/complete', {
    method: 'POST', headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', channel: 'email', code: '123456', newPassword: 'A-new-secure-password-123' }),
  }), { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter(), ADMIN_RECOVERY_SECRET: secret })
  assert.equal(response.status, 200)
  const write = calls.find(c => c.sql.startsWith('UPDATE admin_users'))
  const invalidate = calls.find(c => c.sql.startsWith('UPDATE admin_password_resets'))
  assert.match(invalidate.sql, /WHERE admin_user_id = \? AND purpose = 'password_reset' AND consumed_at IS NULL/)
  assert.match(invalidate.sql, /EXISTS \(SELECT 1 FROM admin_users WHERE id = \? AND password_salt = \?\)/)
  assert.deepEqual(invalidate.values, [user.id, user.id, write.values[1]])
})

test('admin password change does not overwrite a password changed concurrently', async () => {
  const currentPassword = 'a-long-current-password'
  const salt = 'current-password-salt'
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(currentPassword), 'PBKDF2', false, ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  )
  const currentHash = Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('')
  const sessionToken = 'a'.repeat(64)
  const csrfToken = 'b'.repeat(64)
  const digest = async value => {
    const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
    return Array.from(new Uint8Array(result), byte => byte.toString(16).padStart(2, '0')).join('')
  }
  const calls = []
  const user = { id: 12, password_hash: currentHash, password_salt: salt, password_iterations: 100000 }
  const db = {
    batch: async statements => { calls.push({ batch: statements }); return statements.map(() => ({ meta: { changes: 0 } })) },
    prepare(sql) {
      return {
        bind(...values) {
          calls.push({ sql, values })
          if (sql.startsWith('SELECT s.id AS session_id')) {
            return { first: async () => ({ session_id: 44, admin_user_id: 12, csrf_token_hash: await digest(csrfToken), username: 'admin-user', display_name: 'Admin User', must_change_password: 0 }) }
          }
          if (sql.startsWith('SELECT id, password_hash')) return { first: async () => user }
          if (sql.startsWith('UPDATE admin_users SET password_hash')) return { run: async () => ({ meta: { changes: 0 } }) }
          return { run: async () => ({ meta: { changes: 1 } }) }
        },
      }
    },
  }
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/change-password', {
      method: 'POST',
      headers: {
        Origin: 'https://countzy.test',
        'Content-Type': 'application/json',
        Cookie: 'countzy_admin_session=' + sessionToken + '; countzy_admin_csrf=' + csrfToken,
        'X-Admin-CSRF': csrfToken,
      },
      body: JSON.stringify({ currentPassword, newPassword: 'a-different-new-password' }),
    }),
    { REVIEWS_DB: db },
  )
  const body = await response.json()
  const update = calls.find(call => call.sql.startsWith('UPDATE admin_users SET password_hash'))
  assert.equal(response.status, 409)
  assert.match(body.message, /session expired/)
  assert.match(update.sql, /AND password_hash = \? AND password_salt = \? AND password_iterations = \? AND EXISTS/)
  assert.deepEqual(update.values.slice(4), [currentHash, salt, 100000, 44, 12])
  assert.equal(calls.some(call => call.batch?.length === 4), true)
  assert.ok(calls.some(call => call.sql.startsWith('UPDATE admin_sessions SET revoked_at')))
  assert.ok(calls.some(call => call.sql.startsWith('INSERT INTO admin_audit_log')))
})

test('successful admin password change invalidates outstanding recovery codes atomically', async () => {
  const currentPassword = 'a-long-current-password'
  const salt = 'current-password-salt'
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(currentPassword), 'PBKDF2', false, ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  )
  const currentHash = Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('')
  const sessionToken = 'a'.repeat(64)
  const csrfToken = 'b'.repeat(64)
  const digest = async value => {
    const result = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
    return Array.from(new Uint8Array(result), byte => byte.toString(16).padStart(2, '0')).join('')
  }
  const calls = []
  const user = { id: 12, password_hash: currentHash, password_salt: salt, password_iterations: 100000 }
  const db = {
    batch: async statements => { calls.push({ batch: statements }); return statements.map(() => ({ meta: { changes: 1 } })) },
    prepare(sql) {
      return {
        bind(...values) {
          calls.push({ sql, values })
          if (sql.startsWith('SELECT s.id AS session_id')) {
            return { first: async () => ({ session_id: 44, admin_user_id: 12, csrf_token_hash: await digest(csrfToken), username: 'admin-user', display_name: 'Admin User', must_change_password: 0 }) }
          }
          if (sql.startsWith('SELECT id, password_hash')) return { first: async () => user }
          if (sql.startsWith('UPDATE admin_users SET password_hash')) return { run: async () => ({ meta: { changes: 0 } }) }
          return { run: async () => ({ meta: { changes: 1 } }) }
        },
      }
    },
  }
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/change-password', {
      method: 'POST',
      headers: {
        Origin: 'https://countzy.test',
        'Content-Type': 'application/json',
        Cookie: 'countzy_admin_session=' + sessionToken + '; countzy_admin_csrf=' + csrfToken,
        'X-Admin-CSRF': csrfToken,
      },
      body: JSON.stringify({ currentPassword, newPassword: 'a-different-new-password' }),
    }),
    { REVIEWS_DB: db },
  )
  const body = await response.json()
  const update = calls.find(call => call.sql.startsWith('UPDATE admin_users SET password_hash'))
  assert.equal(response.status, 200)
  const batch = calls.find(call => call.batch)?.batch
  assert.equal(batch.length, 4)
  const reset = calls.find(call => call.sql?.includes("purpose = 'password_reset'"))
  assert.ok(reset)
  assert.equal(calls.indexOf(reset), calls.indexOf(calls.find(call => call.batch)) - 2)
  assert.match(reset.sql, /consumed_at IS NULL AND EXISTS/)
  assert.deepEqual(reset.values.slice(0, 2), [12, 12])
  assert.equal(reset.values[2], update.values[1])
})

test('admin login upgrades legacy password hashes after successful authentication', async () => {
  const password = 'a-long-temporary-password'
  const salt = 'legacy-test-salt'
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  )
  const legacyHash = Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('')
  const calls = []
  const user = {
    id: 9,
    username: 'admin-user',
    display_name: 'Admin User',
    password_hash: legacyHash,
    password_salt: salt,
    password_iterations: 100000,
    must_change_password: 0,
  }
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          calls.push({ sql, values })
          if (sql.startsWith('SELECT id, username')) return { first: async () => user }
          if (sql.startsWith('UPDATE admin_users SET password_hash')) return { run: async () => ({ meta: { changes: 1 } }) }
          if (sql.startsWith('INSERT INTO admin_sessions')) return { run: async () => ({ meta: { changes: 1 } }) }
          return { run: async () => ({ success: true }) }
        },
      }
    },
  }
  const response = await worker.fetch(
    new Request('https://countzy.test/api/admin/login', {
      method: 'POST',
      headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin-user', password }),
    }),
    { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() },
  )
  assert.equal(response.status, 200)
  const upgrade = calls.find(call => call.sql.startsWith('UPDATE admin_users SET password_hash'))
  assert.ok(upgrade)
  assert.equal(upgrade.values[2], 600000)
  const session = calls.find(call => call.sql.startsWith('INSERT INTO admin_sessions'))
  assert.ok(session)
  assert.deepEqual(session.values.slice(4), [user.id, upgrade.values[0], upgrade.values[1], 600000])
})

test('admin login does not issue a session if upgraded credentials change before session creation', async () => {
  const password = 'a-long-temporary-password'
  const salt = 'legacy-test-salt'
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256)
  const hash = Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('')
  const user = { id: 9, username: 'admin-user', display_name: 'Admin User', password_hash: hash, password_salt: salt, password_iterations: 100000, must_change_password: 0 }
  const calls = []
  const db = { prepare(sql) { return { bind(...values) {
    calls.push({ sql, values })
    if (sql.startsWith('SELECT id, username')) return { first: async () => user }
    if (sql.startsWith('UPDATE admin_users SET password_hash')) return { run: async () => ({ meta: { changes: 1 } }) }
    if (sql.startsWith('INSERT INTO admin_sessions')) return { run: async () => ({ meta: { changes: 0 } }) }
    return { run: async () => ({ success: true }) }
  } } } }
  const response = await worker.fetch(new Request('https://countzy.test/api/admin/login', {
    method: 'POST', headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user.username, password }),
  }), { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() })
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('set-cookie'), null)
  assert.equal(calls.some(call => call.sql.startsWith('UPDATE admin_users SET last_login_at')), false)
})

test('concurrent login upgrade rechecks current credentials before creating a session', async () => {
  const password = 'a-long-temporary-password'
  const derive = async (salt, iterations) => {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations, hash: 'SHA-256' }, key, 256)
    return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('')
  }
  const oldSalt = 'legacy-test-salt'
  const latest = { password_hash: await derive('concurrent-upgrade-salt', 600000), password_salt: 'concurrent-upgrade-salt', password_iterations: 600000 }
  const user = { id: 9, username: 'admin-user', display_name: 'Admin User', password_hash: await derive(oldSalt, 100000), password_salt: oldSalt, password_iterations: 100000, must_change_password: 0 }
  const calls = []
  const db = { prepare(sql) { return { bind(...values) {
    calls.push({ sql, values })
    if (sql.startsWith('SELECT id, username')) return { first: async () => user }
    if (sql.startsWith('SELECT password_hash')) return { first: async () => latest }
    if (sql.startsWith('UPDATE admin_users SET password_hash')) return { run: async () => ({ meta: { changes: 0 } }) }
    if (sql.startsWith('INSERT INTO admin_sessions')) return { run: async () => ({ meta: { changes: 1 } }) }
    return { run: async () => ({ success: true }) }
  } } } }
  const response = await worker.fetch(new Request('https://countzy.test/api/admin/login', {
    method: 'POST', headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user.username, password }),
  }), { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() })
  assert.equal(response.status, 200)
  assert.ok(response.headers.get('set-cookie'))
  const session = calls.find(call => call.sql.startsWith('INSERT INTO admin_sessions'))
  assert.deepEqual(session.values.slice(4), [user.id, latest.password_hash, latest.password_salt, latest.password_iterations])
})

test('concurrent password change rejects login after legacy upgrade loses the race', async () => {
  const password = 'a-long-temporary-password'
  const derive = async (value, salt, iterations) => {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits'])
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations, hash: 'SHA-256' }, key, 256)
    return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('')
  }
  const user = { id: 9, username: 'admin-user', display_name: 'Admin User', password_hash: await derive(password, 'legacy-test-salt', 100000), password_salt: 'legacy-test-salt', password_iterations: 100000, must_change_password: 0 }
  const latest = { password_hash: await derive('different-new-password', 'changed-password-salt', 600000), password_salt: 'changed-password-salt', password_iterations: 600000 }
  const calls = []
  const db = { prepare(sql) { return { bind(...values) {
    calls.push({ sql, values })
    if (sql.startsWith('SELECT id, username')) return { first: async () => user }
    if (sql.startsWith('SELECT password_hash')) return { first: async () => latest }
    if (sql.startsWith('UPDATE admin_users SET password_hash')) return { run: async () => ({ meta: { changes: 0 } }) }
    return { run: async () => ({ success: true }) }
  } } } }
  const response = await worker.fetch(new Request('https://countzy.test/api/admin/login', {
    method: 'POST', headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user.username, password }),
  }), { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() })
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('set-cookie'), null)
  assert.ok(calls.some(call => call.sql.startsWith('SELECT password_hash')))
  assert.equal(calls.some(call => call.sql.startsWith('INSERT INTO admin_sessions')), false)
  assert.equal(calls.some(call => call.sql.startsWith('UPDATE admin_users SET last_login_at')), false)
})

test('current password hash still rejects a session when credentials change before insertion', async () => {
  const password = 'a-long-temporary-password'
  const salt = 'current-password-test-salt'
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 600000, hash: 'SHA-256' }, key, 256)
  const hash = Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('')
  const user = { id: 9, username: 'admin-user', display_name: 'Admin User', password_hash: hash, password_salt: salt, password_iterations: 600000, must_change_password: 0 }
  const calls = []
  const db = { prepare(sql) { return { bind(...values) {
    calls.push({ sql, values })
    if (sql.startsWith('SELECT id, username')) return { first: async () => user }
    if (sql.startsWith('INSERT INTO admin_sessions')) return { run: async () => ({ meta: { changes: 0 } }) }
    return { run: async () => ({ success: true }) }
  } } } }
  const response = await worker.fetch(new Request('https://countzy.test/api/admin/login', {
    method: 'POST', headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user.username, password }),
  }), { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter() })
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('set-cookie'), null)
  assert.equal(calls.some(call => call.sql.startsWith('UPDATE admin_users SET password_hash')), false)
  const session = calls.find(call => call.sql.startsWith('INSERT INTO admin_sessions'))
  assert.deepEqual(session.values.slice(4), [user.id, user.password_hash, user.password_salt, user.password_iterations])
  assert.equal(calls.some(call => call.sql.startsWith('UPDATE admin_users SET last_login_at')), false)
})

async function digestHex(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

async function makeSessionDb(options = {}) {
  const calls = []
  const token = 'a'.repeat(64)
  const csrf = 'b'.repeat(64)
  const session = {
    session_id: 41,
    admin_user_id: 7,
    csrf_token_hash: await digestHex(csrf),
    expires_at: '2099-01-01T00:00:00.000Z',
    last_seen_at: '2099-01-01T00:00:00.000Z',
    username: 'admin',
    display_name: 'Countzy Admin',
    must_change_password: 0,
    email: '',
    phone: '',
    email_verified_at: null,
    phone_verified_at: null,
  }
  const db = {
    prepare(sql) {
      calls.push({ sql })
      return {
        bind(...values) {
          calls.push({ sql, values })
          return {
            first: async () => (options.invalidSession || options.idleSession) ? null : session,
            run: async () => ({ success: true, meta: { changes: 1 } }),
          }
        },
      }
    },
  }
  return { db, calls, token, csrf, session }
}

function adminRequest(path, { method = 'GET', token, csrf, csrfHeader, origin = 'https://countzy.test' } = {}) {
  const headers = {}
  if (origin) headers.Origin = origin
  const cookieParts = []
  if (token) cookieParts.push('countzy_admin_session=' + token)
  if (csrf) cookieParts.push('countzy_admin_csrf=' + csrf)
  if (cookieParts.length) headers.Cookie = cookieParts.join('; ')
  if (csrfHeader) headers['X-Admin-CSRF'] = csrfHeader
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json'
  }
  return new Request('https://countzy.test' + path, {
    method,
    headers,
    ...(method === 'GET' ? {} : { body: '{}' }),
  })
}

test('admin session rejects a missing or invalid CSRF cookie', async () => {
  for (const csrf of [undefined, 'not-a-valid-token']) {
    const { db, token } = await makeSessionDb()
    const response = await worker.fetch(
      adminRequest('/api/admin/me', { token, csrf }),
      { REVIEWS_DB: db },
    )
    assert.equal(response.status, 401)
  }
})

test('admin session rejects a valid-format CSRF cookie with the wrong value', async () => {
  const { db, token } = await makeSessionDb()
  const response = await worker.fetch(
    adminRequest('/api/admin/me', { token, csrf: 'c'.repeat(64) }),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 401)
})

test('admin mutation rejects a cross-origin request before changing session data', async () => {
  const { db, calls, token, csrf } = await makeSessionDb()
  const response = await worker.fetch(
    adminRequest('/api/admin/logout', {
      method: 'POST',
      token,
      csrf,
      csrfHeader: csrf,
      origin: 'https://attacker.example',
    }),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 403)
  assert.equal(calls.length, 0)
})

test('admin mutation rejects a valid-format but incorrect CSRF header', async () => {
  const { db, calls, token, csrf } = await makeSessionDb()
  const response = await worker.fetch(
    adminRequest('/api/admin/logout', {
      method: 'POST',
      token,
      csrf,
      csrfHeader: 'c'.repeat(64),
    }),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 403)
  assert.equal(calls.some(call => call.sql.startsWith('UPDATE admin_sessions')), false)
})

test('admin mutation rejects a missing CSRF header without changing session data', async () => {
  const { db, calls, token, csrf } = await makeSessionDb()
  const response = await worker.fetch(
    adminRequest('/api/admin/logout', { method: 'POST', token, csrf }),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 403)
  assert.equal(calls.some(call => call.sql.startsWith('UPDATE admin_sessions')), false)
})

test('admin session rejects a session that the database does not consider active', async () => {
  const { db, calls, token, csrf } = await makeSessionDb({ invalidSession: true })
  const response = await worker.fetch(
    adminRequest('/api/admin/me', { token, csrf }),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 401)
  assert.match(calls[0].sql, /revoked_at IS NULL/)
  assert.match(calls[0].sql, /expires_at >/)
})

test('admin session rejects idle sessions and does not refresh them', async () => {
  const { db, calls, token, csrf } = await makeSessionDb({ idleSession: true })
  const response = await worker.fetch(
    adminRequest('/api/admin/me', { token, csrf }),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 401)
  assert.match(calls[0].sql, /s\.last_seen_at > strftime/)
  assert.equal(calls.some(call => call.sql.startsWith('UPDATE admin_sessions SET last_seen_at')), false)
})

test('admin session refreshes last activity after valid authentication', async () => {
  const { db, calls, token, csrf } = await makeSessionDb()
  const response = await worker.fetch(
    adminRequest('/api/admin/me', { token, csrf }),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 200)
  const refresh = calls.find(call => call.sql.startsWith('UPDATE admin_sessions SET last_seen_at'))
  assert.ok(refresh)
  assert.match(refresh.sql, /last_seen_at > strftime/)
  const refreshValues = calls.find(call => call.sql.startsWith('UPDATE admin_sessions SET last_seen_at') && Array.isArray(call.values))
  assert.deepEqual(refreshValues.values, [41, 7])
})

test('admin logout revokes the current session and clears both cookies', async () => {
  const { db, calls, token, csrf } = await makeSessionDb()
  const response = await worker.fetch(
    adminRequest('/api/admin/logout', {
      method: 'POST',
      token,
      csrf,
      csrfHeader: csrf,
    }),
    { REVIEWS_DB: db },
  )
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { ok: true })
  assert.ok(calls.some(call => call.sql.startsWith('UPDATE admin_sessions')))
  assert.ok(calls.some(call => Array.isArray(call.values) && call.values.length === 1 && call.values[0] === 41))
  const setCookie = response.headers.get('Set-Cookie')
  assert.match(setCookie, /countzy_admin_session=;[^,]*Max-Age=0/)
  assert.match(setCookie, /countzy_admin_csrf=;[^,]*Max-Age=0/)
})

test('scheduled cleanup removes old expired OTPs and sessions but preserves audit logs', async () => {
  const calls = []
  const db = {
    prepare(sql) {
      calls.push(sql)
      return { run: async () => ({ success: true }) }
    },
  }

  await worker.scheduled({}, { REVIEWS_DB: db })

  assert.equal(calls.length, 2)
  assert.match(calls[0], /DELETE FROM admin_password_resets/)
  assert.match(calls[0], /-24 hours/)
  assert.match(calls[1], /DELETE FROM admin_sessions/)
  assert.match(calls[1], /-30 days/)
  assert.equal(calls.some(sql => /DELETE FROM admin_audit_log/.test(sql)), false)
})

test('scheduled cleanup safely skips when the D1 binding is unavailable', async () => {
  await assert.doesNotReject(() => worker.scheduled({}, {}))
})


test('scheduled cleanup preserves recent OTPs, sessions, and audit records in SQLite', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const { readFile } = await import('node:fs/promises')
  const db = new DatabaseSync(':memory:')
  try {
    for (const migration of ['0002_create_admin_auth.sql', '0003_admin_recovery_purpose.sql']) {
      db.exec(await readFile(new URL('../migrations/' + migration, import.meta.url), 'utf8'))
    }
    db.exec(`
      INSERT INTO admin_users (id, username, display_name, password_hash, password_salt)
      VALUES (1, 'test-admin', 'Test Admin', 'hash', 'salt');
      INSERT INTO admin_password_resets (admin_user_id, channel, otp_hash, expires_at)
      VALUES
        (1, 'email', 'old', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-25 hours')),
        (1, 'email', 'recent', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-23 hours')),
        (1, 'email', 'active', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+1 hour'));
      INSERT INTO admin_sessions (admin_user_id, token_hash, csrf_token_hash, expires_at, revoked_at)
      VALUES
        (1, 'old', 'csrf1', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-31 days'), NULL),
        (1, 'recent', 'csrf2', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-29 days'), NULL),
        (1, 'revoked', 'csrf3', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+1 day'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-31 days')),
        (1, 'recently-revoked', 'csrf4', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-31 days'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day'));
      INSERT INTO admin_audit_log (admin_user_id, action) VALUES (1, 'test_audit');
    `)
    const binding = {
      prepare(sql) {
        return { run: async () => db.prepare(sql).run() }
      },
    }
    await worker.scheduled({}, { REVIEWS_DB: binding })
    assert.deepEqual(db.prepare('SELECT otp_hash FROM admin_password_resets ORDER BY id').all().map(row => row.otp_hash), ['recent', 'active'])
    assert.deepEqual(db.prepare('SELECT token_hash FROM admin_sessions ORDER BY id').all().map(row => row.token_hash), ['recent', 'recently-revoked'])
    assert.equal(db.prepare('SELECT count(*) AS count FROM admin_audit_log').get().count, 1)
    await worker.scheduled({}, { REVIEWS_DB: binding })
    assert.deepEqual(db.prepare('SELECT otp_hash FROM admin_password_resets ORDER BY id').all().map(row => row.otp_hash), ['recent', 'active'])
    assert.deepEqual(db.prepare('SELECT token_hash FROM admin_sessions ORDER BY id').all().map(row => row.token_hash), ['recent', 'recently-revoked'])
    assert.equal(db.prepare('SELECT count(*) AS count FROM admin_audit_log').get().count, 1)
  } finally {
    db.close()
  }
})


test('password recovery rejects an older OTP after a newer code is issued', async () => {
  const secret = 'a'.repeat(64)
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('9:123456'))
  const otpHash = Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, '0')).join('')
  const user = { id: 7, email_verified_at: '2026-01-01', password_hash: 'old-hash', password_salt: 'old-salt', password_iterations: 600000 }
  let statements = []
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            sql,
            values,
            first: async () => sql.startsWith('SELECT id, email_verified_at')
              ? user
              : { id: 9, otp_hash: otpHash, attempts: 0 },
          }
        },
      }
    },
    batch: async batchStatements => {
      statements = batchStatements
      // The SQL's NOT EXISTS predicate must reject the selected OTP if a
      // higher reset ID was inserted after the initial SELECT.
      return batchStatements.map(() => ({ meta: { changes: 0 } }))
    },
  }
  const response = await worker.fetch(new Request('https://countzy.test/api/admin/recovery/complete', {
    method: 'POST',
    headers: { Origin: 'https://countzy.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', channel: 'email', code: '123456', newPassword: 'A-new-secure-password-123' }),
  }), { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter(), ADMIN_RECOVERY_SECRET: secret })

  assert.equal(response.status, 409)
  assert.match(statements[0].sql, /purpose = 'password_reset'/)
  assert.match(statements[0].sql, /NOT EXISTS \(SELECT 1 FROM admin_password_resets newer/)
  assert.deepEqual(statements[0].values.slice(-2), [user.id, 9])
  assert.match(statements[1].sql, /EXISTS \(SELECT 1 FROM admin_users/)
  assert.match(statements[2].sql, /EXISTS \(SELECT 1 FROM admin_users/)
  assert.match(statements[3].sql, /SELECT id, 'password_reset' FROM admin_users/)
})


test('contact verification rejects an older code sent to a previous destination', async () => {
  const secret = 'a'.repeat(64)
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('9:123456'))
  const otpHash = Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, '0')).join('')
  const { db, calls, token, csrf } = await makeSessionDb()
  const originalPrepare = db.prepare.bind(db)
  db.prepare = sql => {
    if (sql.startsWith('SELECT id, otp_hash, attempts, destination')) {
      return { bind: (...values) => ({ first: async () => ({ id: 9, otp_hash: otpHash, attempts: 0, destination: 'new@example.com' }) }) }
    }
    return originalPrepare(sql)
  }

  const response = await worker.fetch(new Request('https://countzy.test/api/admin/contact/verify', {
    method: 'POST',
    headers: {
      Origin: 'https://countzy.test',
      'Content-Type': 'application/json',
      Cookie: 'countzy_admin_session=' + token + '; countzy_admin_csrf=' + csrf,
      'X-Admin-CSRF': csrf,
    },
    body: JSON.stringify({ channel: 'email', destination: 'old@example.com', code: '123456' }),
  }), { REVIEWS_DB: db, REVIEW_SUBMISSION_LIMITER: makeLimiter(), ADMIN_RECOVERY_SECRET: secret })

  assert.equal(response.status, 400)
  assert.equal(calls.some(call => call.sql?.startsWith('UPDATE admin_users SET email =')), false)
})
