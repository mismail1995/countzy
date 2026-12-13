import React, { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './admin.css'

const csrfCookie = () => {
  const entry = document.cookie.split('; ').find(item => item.startsWith('countzy_admin_csrf='))
  return entry ? decodeURIComponent(entry.slice('countzy_admin_csrf='.length)) : ''
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {})
  if (options.body) headers.set('Content-Type', 'application/json')
  if (options.method && options.method !== 'GET') headers.set('X-Admin-CSRF', csrfCookie())
  const response = await fetch(path, { ...options, headers, credentials: 'same-origin', cache: 'no-store' })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong. Please try again.')
    error.code = data.code
    throw error
  }
  return data
}

function AdminApp() {
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [reviews, setReviews] = useState([])
  const [status, setStatus] = useState('pending')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [recoveryUsername, setRecoveryUsername] = useState('')
  const [recoveryChannel, setRecoveryChannel] = useState('email')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [contactChannel, setContactChannel] = useState('email')
  const [contactDestination, setContactDestination] = useState('')
  const [contactCode, setContactCode] = useState('')

  const loadReviews = useCallback(async (nextStatus = status) => {
    setBusy(true); setError('')
    try {
      const data = await api('/api/admin/reviews?status=' + encodeURIComponent(nextStatus))
      setReviews(data.reviews || [])
    } catch (err) {
      if (err.code === 'PASSWORD_CHANGE_REQUIRED') setAdmin(current => current ? { ...current, mustChangePassword: true } : current)
      else setError(err.message)
    } finally { setBusy(false) }
  }, [status])

  const checkSession = useCallback(async () => {
    try {
      const data = await api('/api/admin/me')
      setAdmin(data.admin)
      if (!data.admin.mustChangePassword) await loadReviews('pending')
    } catch { setAdmin(null) }
    finally { setLoading(false) }
  }, [loadReviews])

  useEffect(() => { checkSession() }, [checkSession])

  async function signIn(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const data = await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) })
      setAdmin(data.admin); setPassword('')
      setNotice(data.admin.mustChangePassword ? 'Please set a new password to continue.' : 'Signed in successfully.')
      if (!data.admin.mustChangePassword) await loadReviews('pending')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function changePassword(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await api('/api/admin/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) })
      setCurrentPassword(''); setNewPassword('')
      setAdmin(current => ({ ...current, mustChangePassword: false }))
      setNotice('Your password has been changed.')
      await loadReviews('pending')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function updateReview(id, nextStatus) {
    if (!window.confirm('Are you sure you want to ' + nextStatus + ' this review?')) return
    setBusy(true); setError(''); setNotice('')
    try {
      await api('/api/admin/reviews/' + id, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) })
      setNotice('Review ' + nextStatus + '.'); await loadReviews(status)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function deleteReview(id) {
    if (!window.confirm('Permanently delete this review? This cannot be undone.')) return
    setBusy(true); setError(''); setNotice('')
    try {
      await api('/api/admin/reviews/' + id, { method: 'DELETE' })
      setNotice('Review deleted.'); await loadReviews(status)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function signOut() {
    setBusy(true); setError('')
    try { await api('/api/admin/logout', { method: 'POST' }); setAdmin(null); setReviews([]); setNotice('You have signed out.') }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function sendContactCode(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const data = await api('/api/admin/contact/start', { method: 'POST', body: JSON.stringify({ channel: contactChannel, destination: contactDestination }) })
      setNotice(data.message)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function verifyContact(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const data = await api('/api/admin/contact/verify', { method: 'POST', body: JSON.stringify({ channel: contactChannel, destination: contactDestination, code: contactCode }) })
      setNotice(data.message); setContactCode('')
      const refreshed = await api('/api/admin/me'); setAdmin(refreshed.admin)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function requestRecoveryCode(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const data = await api('/api/admin/recovery/start', { method: 'POST', body: JSON.stringify({ username: recoveryUsername, channel: recoveryChannel }) })
      setNotice(data.message)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  async function completeRecovery(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const data = await api('/api/admin/recovery/complete', { method: 'POST', body: JSON.stringify({ username: recoveryUsername, channel: recoveryChannel, code: recoveryCode, newPassword: recoveryPassword }) })
      setNotice(data.message); setRecoveryMode(false); setRecoveryCode(''); setRecoveryPassword(''); setUsername(recoveryUsername)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  if (loading) return <main className="admin-shell"><div className="admin-card"><p>Loading secure admin session…</p></div></main>

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <a className="admin-brand" href="/" aria-label="Countzy home"><span className="brand-mark">C</span><span>Countzy <small>PRIVATE ADMIN</small></span></a>
        {admin && <button className="button button-quiet" onClick={signOut} disabled={busy}>Sign out</button>}
      </header>

      {error && <div className="notice notice-error" role="alert">{error}</div>}
      {notice && <div className="notice notice-success" role="status">{notice}</div>}

      {!admin ? recoveryMode ? (
        <section className="admin-card auth-card">
          <div className="eyebrow">ACCOUNT RECOVERY</div><h1>Reset your password</h1>
          <p className="muted">Choose the verified email or mobile number on your admin account. The code expires in 5 minutes.</p>
          <form onSubmit={requestRecoveryCode}>
            <label htmlFor="recovery-username">Admin username</label>
            <input id="recovery-username" value={recoveryUsername} onChange={e => setRecoveryUsername(e.target.value)} autoComplete="username" required />
            <label htmlFor="recovery-channel">Send code by</label>
            <select id="recovery-channel" value={recoveryChannel} onChange={e => setRecoveryChannel(e.target.value)}><option value="email">Email</option><option value="sms">Mobile SMS</option></select>
            <button className="button button-primary button-wide" disabled={busy}>Send verification code</button>
          </form>
          <form onSubmit={completeRecovery} className="recovery-second-step">
            <label htmlFor="recovery-code">6-digit code</label>
            <input id="recovery-code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={recoveryCode} onChange={e => setRecoveryCode(e.target.value)} required />
            <label htmlFor="recovery-new-password">New password (at least 14 characters)</label>
            <input id="recovery-new-password" type="password" autoComplete="new-password" minLength="14" maxLength="128" value={recoveryPassword} onChange={e => setRecoveryPassword(e.target.value)} required />
            <button className="button button-primary button-wide" disabled={busy}>Verify code and reset password</button>
          </form>
          <button className="text-button" onClick={() => { setRecoveryMode(false); setNotice(''); setError('') }}>Back to sign in</button>
        </section>
      ) : (
        <section className="admin-card auth-card">
          <div className="eyebrow">RESTRICTED ACCESS</div><h1>Admin sign in</h1>
          <p className="muted">This area is only for the two authorised Countzy administrators.</p>
          <form onSubmit={signIn}>
            <label htmlFor="admin-username">Username</label>
            <input id="admin-username" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required maxLength="32" />
            <label htmlFor="admin-password">Password</label>
            <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required maxLength="128" />
            <button className="button button-primary button-wide" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button>
          </form>
          <button className="text-button" onClick={() => { setRecoveryMode(true); setRecoveryUsername(username); setNotice(''); setError('') }}>Forgot password?</button>
          <p className="footnote">Recovery is available only after your email or mobile number has been verified.</p>
        </section>
      ) : admin.mustChangePassword ? (
        <section className="admin-card auth-card">
          <div className="eyebrow">FIRST SIGN-IN SECURITY</div><h1>Change temporary password</h1>
          <p className="muted">Set a new password before opening the review dashboard. Use at least 14 characters.</p>
          <form onSubmit={changePassword}>
            <label htmlFor="current-password">Temporary password</label>
            <input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
            <label htmlFor="new-password">New password</label>
            <input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength="14" maxLength="128" required />
            <button className="button button-primary button-wide" type="submit" disabled={busy}>{busy ? 'Updating…' : 'Save new password'}</button>
          </form>
        </section>
      ) : (
        <section className="dashboard">
          <div className="dashboard-heading">
            <div><div className="eyebrow">COUNTZY MANAGEMENT</div><h1>Review dashboard</h1><p className="muted">Welcome, {admin.displayName}. Manage feedback and secure recovery contacts.</p></div>
            <button className="button button-quiet" onClick={() => loadReviews(status)} disabled={busy}>Refresh</button>
          </div>
          <section className="admin-card recovery-settings">
            <div className="settings-heading"><div><h2>Recovery contacts</h2><p className="muted">Verify an email and mobile number so you can recover your account using either method.</p></div></div>
            <div className="verification-status">
              <span className={admin.emailVerified ? 'verified' : 'unverified'}>{admin.emailVerified ? '✓ Email verified' : 'Email not verified'}</span>
              <span className={admin.phoneVerified ? 'verified' : 'unverified'}>{admin.phoneVerified ? '✓ Mobile verified' : 'Mobile not verified'}</span>
            </div>
            <form className="contact-form" onSubmit={sendContactCode}>
              <label htmlFor="contact-method">Contact method</label>
              <select id="contact-method" value={contactChannel} onChange={e => setContactChannel(e.target.value)}><option value="email">Email</option><option value="sms">Mobile SMS</option></select>
              <label htmlFor="contact-destination">{contactChannel === 'email' ? 'Email address' : 'Mobile number with country code'}</label>
              <input id="contact-destination" value={contactDestination} onChange={e => setContactDestination(e.target.value)} placeholder={contactChannel === 'email' ? 'you@example.com' : '+923001234567'} required />
              <button className="button button-primary" disabled={busy}>Send verification code</button>
            </form>
            <form className="contact-verify-form" onSubmit={verifyContact}>
              <label htmlFor="contact-code">Enter the 6-digit code</label>
              <input id="contact-code" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={contactCode} onChange={e => setContactCode(e.target.value)} required />
              <button className="button button-quiet" disabled={busy}>Verify contact</button>
            </form>
            <p className="footnote">Codes expire after 5 minutes. Verify both methods separately. Changing a contact requires verifying the new address or number again.</p>
          </section>
          <nav className="status-tabs" aria-label="Review status">
            {['pending','approved','rejected'].map(item => <button key={item} className={status === item ? 'active' : ''} onClick={() => { setStatus(item); loadReviews(item) }}>{item[0].toUpperCase()+item.slice(1)}</button>)}
          </nav>
          <div className="review-list" aria-live="polite">
            {busy && <p className="empty-state">Loading reviews…</p>}
            {!busy && reviews.length === 0 && <p className="empty-state">No {status} reviews right now.</p>}
            {!busy && reviews.map(review => (
              <article className="review-card" key={review.id}>
                <div className="review-top"><span className="stars" aria-label={review.rating + ' out of 5 stars'}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</span><span className="review-date">{new Date(review.created_at).toLocaleString()}</span></div>
                <p className="review-message">{review.message}</p>
                <div className="review-meta"><strong>{review.display_name || 'Anonymous'}</strong><span>{review.category}</span><span>#{review.id}</span></div>
                <div className="review-actions">
                  {status !== 'approved' && <button className="button button-primary" onClick={() => updateReview(review.id, 'approved')} disabled={busy}>Approve</button>}
                  {status !== 'rejected' && <button className="button button-quiet" onClick={() => updateReview(review.id, 'rejected')} disabled={busy}>Reject</button>}
                  <button className="button button-danger" onClick={() => deleteReview(review.id)} disabled={busy}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <footer className="admin-footer">Countzy private administration · Secure access only</footer>
    </main>
  )
}

createRoot(document.getElementById('admin-root')).render(<React.StrictMode><AdminApp /></React.StrictMode>)
