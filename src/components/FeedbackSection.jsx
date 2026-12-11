import { useRef, useState } from 'react'
import './FeedbackSection.css'

const ratingLabels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']
const topics = ['Suggestion', 'Bug report', 'Praise', 'Other']
const cooldownKey = 'countzy-feedback-last-sent'
const WEB3FORMS_URL = 'https://api.web3forms.com/submit'

function LockIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></svg>
}

function StarIcon({ filled }) {
  return <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="m16 3.5 3.85 7.8 8.6 1.25-6.22 6.06 1.47 8.56L16 23.13l-7.7 4.04 1.47-8.56-6.22-6.06 8.6-1.25L16 3.5Z" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg>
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

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export default function FeedbackSection() {
  const config = getFeedbackConfig()
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [topic, setTopic] = useState('')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [honeypot, setHoneypot] = useState('')
  const stars = useRef([])
  const shownRating = hover || rating

  function handleStarKey(event, value) {
    let next = value
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = Math.min(5, value + 1)
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = Math.max(1, value - 1)
    else if (event.key === 'Home') next = 1
    else if (event.key === 'End') next = 5
    else return

    event.preventDefault()
    setRating(next)
    setHover(0)
    stars.current[next - 1]?.focus()
  }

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

    if (!rating && !message.trim()) {
      setError('Please select a rating or write a short message.')
      return
    }

    const cleanEmail = email.trim()
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address, or leave the email field blank.')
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
        rating: rating ? String(rating) : '',
        rating_label: ratingLabels[rating],
        category: topic,
        message: message.trim(),
        email: cleanEmail,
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
    setRating(0)
    setHover(0)
    setTopic('')
    setMessage('')
    setEmail('')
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
              <span className="countzy-feedback-pill">YOUR VOICE MATTERS</span>
              <h2 id="countzy-feedback-title">Help us make Countzy better</h2>
              <p>Your feedback helps us improve. Share a quick rating, report an issue, or suggest a feature.</p>
            </div>

            <form className="countzy-feedback-form" onSubmit={handleSubmit} noValidate>
              <fieldset className="countzy-feedback-rating">
                <legend>How was your experience? <span>Optional</span></legend>
                <div className="countzy-feedback-stars" role="radiogroup" aria-label="Rate your Countzy experience">
                  {[1, 2, 3, 4, 5].map(value => (
                    <button
                      key={value}
                      ref={element => { stars.current[value - 1] = element }}
                      type="button"
                      role="radio"
                      aria-checked={rating === value}
                      aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                      tabIndex={rating === value || (!rating && value === 1) ? 0 : -1}
                      className={`countzy-feedback-star${value <= shownRating ? ' is-filled' : ''}`}
                      onClick={() => { setRating(value); setHover(0); setError('') }}
                      onKeyDown={event => handleStarKey(event, value)}
                      onMouseEnter={() => setHover(value)}
                      onMouseLeave={() => setHover(0)}
                      onFocus={() => setHover(0)}
                    >
                      <StarIcon filled={value <= shownRating}/>
                    </button>
                  ))}
                </div>
                <p className="countzy-feedback-rating-label" aria-live="polite">
                  {shownRating ? ratingLabels[shownRating] : 'Choose a rating if you like'}
                </p>
              </fieldset>

              <fieldset className="countzy-feedback-topics">
                <legend>What is this about? <span>Optional</span></legend>
                <div className="countzy-feedback-chips">
                  {topics.map(item => (
                    <button
                      type="button"
                      key={item}
                      className={topic === item ? 'active' : ''}
                      aria-pressed={topic === item}
                      onClick={() => { setTopic(topic === item ? '' : item); setError('') }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="countzy-feedback-field">
                <span>Your message <small>Optional · up to 500 characters</small></span>
                <textarea
                  value={message}
                  onChange={event => { setMessage(event.target.value.slice(0, 500)); setError('') }}
                  maxLength={500}
                  placeholder="Tell us what you liked or what we can improve..."
                  aria-label="Your feedback message"
                />
                <span className="countzy-feedback-count">{message.length}/500</span>
              </label>

              <label className="countzy-feedback-field">
                <span>Email <small>Optional · only if you would like a reply</small></span>
                <input
                  type="email"
                  value={email}
                  onChange={event => { setEmail(event.target.value); setError('') }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                />
              </label>

              <label className="countzy-feedback-honeypot" aria-hidden="true">
                Leave this field empty
                <input name="website" tabIndex="-1" autoComplete="off" value={honeypot} onChange={event => setHoneypot(event.target.value)}/>
              </label>

              <div className="countzy-feedback-privacy">
                <LockIcon/>
                <span>Your counter text is never included. Only the feedback and contact details you enter here are submitted.</span>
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
