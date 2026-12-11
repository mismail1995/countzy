import { useState } from 'react'
import './FeedbackSection.css'

const cooldownKey = 'countzy-feedback-last-sent'
const WEB3FORMS_URL = 'https://api.web3forms.com/submit'

function LockIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></svg>
}

function getFeedbackConfig() {
  const endpoint = String(import.meta.env.VITE_FEEDBACK_ENDPOINT || '').trim()
  const web3formsKey = String(import.meta.env.VITE_WEB3FORMS_KEY || '').trim()
  const format = String(import.meta.env.VITE_FEEDBACK_FORMAT || 'json').trim().toLowerCase()
  return {
    endpoint: endpoint || (web3formsKey ? WEB3FORMS_URL : ''),
    web3formsKey,
    format: format === 'form' ? 'form' : 'json',
    isWeb3Forms: !endpoint && Boolean(web3formsKey),
  }
}

export default function FeedbackSection() {
  const config = getFeedbackConfig()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [honeypot, setHoneypot] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) return
    setError('')

    if (honeypot) {
      setSent(true)
      return
    }
    if (!config.endpoint) {
      setError('Feedback is temporarily unavailable. Please try again later.')
      return
    }
    if (!message.trim()) {
      setError('Please write your feedback before sending.')
      return
    }

    try {
      const lastSent = Number(localStorage.getItem(cooldownKey) || 0)
      if (lastSent && Date.now() - lastSent < 60000) {
        setError('Thank you for your feedback. Please wait one minute before sending another message.')
        return
      }
    } catch {
      // Storage can be unavailable in private browsing; submission can still continue.
    }

    setSending(true)
    try {
      const payload = {
        subject: 'Countzy website feedback',
        message: message.trim(),
        page: window.location.href,
        source: 'Countzy Feedback Card',
      }
      if (config.web3formsKey) payload.access_key = config.web3formsKey

      const requestOptions = {
        method: 'POST',
        headers: { Accept: 'application/json' },
      }
      if (config.format === 'form' && !config.isWeb3Forms) {
        requestOptions.headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8'
        requestOptions.body = new URLSearchParams(payload).toString()
      } else {
        requestOptions.headers['Content-Type'] = 'application/json'
        requestOptions.body = JSON.stringify(payload)
      }

      const response = await fetch(config.endpoint, requestOptions)
      const responseText = await response.text()
      let result = {}
      if (responseText) {
        try {
          result = JSON.parse(responseText)
        } catch {
          result = { message: responseText }
        }
      }

      if (!response.ok || result.success === false || result.ok === false) {
        throw new Error(result.message || result.error || 'The feedback service rejected the request.')
      }
      if (config.isWeb3Forms && result.success !== true) {
        throw new Error(result.message || 'The feedback service could not confirm delivery.')
      }

      try {
        localStorage.setItem(cooldownKey, String(Date.now()))
      } catch {
        // Do not block a successful submission if browser storage is unavailable.
      }
      setSent(true)
    } catch (submitError) {
      setError(submitError?.message && submitError.message !== 'Failed to fetch'
        ? 'We could not send your feedback. Please check the connection and try again.'
        : 'Connection problem. Please check your internet and try again.')
    } finally {
      setSending(false)
    }
  }

  function sendAnother() {
    setMessage('')
    setError('')
    setHoneypot('')
    setSent(false)
  }

  return (
    <section className="countzy-feedback-section" aria-labelledby="countzy-feedback-title">
      <div className="countzy-feedback-card">
        {!sent ? (
          <details className="countzy-feedback-details">
            <summary className="countzy-feedback-summary">
              <span><strong>Share feedback</strong><small>Help us improve Countzy</small></span>
              <span className="countzy-feedback-toggle" aria-hidden="true">+</span>
            </summary>
            <div className="countzy-feedback-expanded">
              <div className="countzy-feedback-heading">
                <h2 id="countzy-feedback-title">Your feedback matters</h2>
                <p>Tell us what you think or how we can improve Countzy.</p>
              </div>

              <form className="countzy-feedback-form" onSubmit={handleSubmit} noValidate>
                <label className="countzy-feedback-field">
                  <span>Your feedback <small>Up to 500 characters</small></span>
                  <textarea
                    value={message}
                    onChange={event => { setMessage(event.target.value.slice(0, 500)); setError('') }}
                    maxLength={500}
                    placeholder="Write your feedback here..."
                    aria-label="Your feedback"
                    required
                  />
                  <span className="countzy-feedback-count">{message.length}/500</span>
                </label>

                <label className="countzy-feedback-honeypot" aria-hidden="true">
                  Leave this field empty
                  <input name="website" tabIndex="-1" autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)}/>
                </label>

                <div className="countzy-feedback-privacy">
                  <LockIcon/>
                  <span>Your counter text is never included. Only the feedback you enter here is submitted.</span>
                </div>

                {!config.endpoint && (
                  <p className="countzy-feedback-config" role="status">
                    Feedback is not connected yet. The site owner needs to configure a feedback endpoint.
                  </p>
                )}
                {error && <p className="countzy-feedback-error" role="alert">{error}</p>}

                <button className="countzy-feedback-submit" type="submit" disabled={!config.endpoint || sending}>
                  {sending ? <><span className="countzy-feedback-spinner" aria-hidden="true"/>Sending feedback...</> : 'Send feedback'}
                </button>
              </form>
            </div>
          </details>
        ) : (
          <div className="countzy-feedback-success" role="status" aria-live="polite">
            <span className="countzy-feedback-success-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7"/></svg></span>
            <h2>Thank you for helping Countzy improve!</h2>
            <p>Your feedback has been submitted successfully.</p>
            <button type="button" onClick={sendAnother}>Send another response</button>
          </div>
        )}
      </div>
    </section>
  )
}
