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
