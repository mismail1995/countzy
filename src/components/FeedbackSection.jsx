import { useState } from 'react'
import './FeedbackSection.css'

// Configure VITE_FEEDBACK_ENDPOINT in the deployment environment when a backend is ready.
const FEEDBACK_CONFIG = {
  endpointUrl: String(import.meta.env.VITE_FEEDBACK_ENDPOINT || '').trim(),
  timeoutMs: 8000,
}

const TOPICS = ['Suggestion', 'Bug report', 'Praise', 'Other']
const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent']

export default function FeedbackSection() {
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [category, setCategory] = useState('')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')

  const selectedRating = hoverRating || rating

  function resetForm() {
    setRating(0)
    setHoverRating(0)
    setCategory('')
    setMessage('')
    setEmail('')
    setError('')
    setConfirmation('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) return
    setError('')

    const cleanMessage = message.trim()
    const cleanEmail = email.trim()
    if (!rating && !category && !cleanMessage) {
      setError('Please add a rating, choose a topic, or write a message.')
      return
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address, or leave it blank.')
      return
    }

    const payload = {
      rating: rating || null,
      category: category || null,
      message: cleanMessage,
      email: cleanEmail || null,
      pageUrl: window.location.href,
      userAgent: navigator.userAgent,
      submittedAt: new Date().toISOString(),
    }

    setSending(true)
    try {
      if (FEEDBACK_CONFIG.endpointUrl) {
        const controller = new AbortController()
        const timeout = window.setTimeout(() => controller.abort(), FEEDBACK_CONFIG.timeoutMs)
        try {
          const response = await fetch(FEEDBACK_CONFIG.endpointUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal,
          })
          if (!response.ok) throw new Error('Feedback service returned an error.')
        } finally {
          window.clearTimeout(timeout)
        }
        setConfirmation('sent')
      } else {
        // No backend configured: confirm the local demo flow without pretending data was transmitted.
        await new Promise(resolve => window.setTimeout(resolve, 450))
        setConfirmation('local')
      }
    } catch (submitError) {
      setError(submitError?.name === 'AbortError'
        ? 'The request timed out. Please try again.'
        : 'We could not send your feedback. Please check your connection and try again.')
    } finally {
      setSending(false)
    }
  }

  if (confirmation) {
    return (
      <section className="countzy-feedback-section" aria-labelledby="countzy-feedback-title">
        <div className="countzy-feedback-card countzy-feedback-simple countzy-feedback-confirmation" role="status" aria-live="polite">
          <div className="countzy-feedback-confirmation-icon" aria-hidden="true">✓</div>
          <h2 id="countzy-feedback-title">Thank you for your feedback!</h2>
          <p>{confirmation === 'sent'
            ? 'Your feedback has been sent. Your note helps improve Countzy.'
            : 'Your feedback preview is complete. It has not been sent or stored because a submission endpoint is not configured yet.'}</p>
          <button className="countzy-feedback-submit" type="button" onClick={resetForm}>Send another response</button>
        </div>
      </section>
    )
  }

  return (
    <section className="countzy-feedback-section" aria-labelledby="countzy-feedback-title">
      <div className="countzy-feedback-card countzy-feedback-simple">
        <h2 id="countzy-feedback-title">Help us improve Countzy</h2>
        <p className="countzy-feedback-intro">Share a quick rating or tell us what we can do better.</p>
        <form className="countzy-feedback-form" onSubmit={handleSubmit}>
          <fieldset className="countzy-feedback-rating">
            <legend>How was your experience? <span>Optional</span></legend>
            <div className="countzy-feedback-stars" onMouseLeave={() => setHoverRating(0)}>
              {[1, 2, 3, 4, 5].map(value => (
                <button
                  key={value}
                  type="button"
                  className={value <= selectedRating ? 'is-selected' : ''}
                  onMouseEnter={() => setHoverRating(value)}
                  onFocus={() => setHoverRating(value)}
                  onBlur={() => setHoverRating(0)}
                  onClick={() => setRating(value)}
                  onKeyDown={event => {
                    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') { event.preventDefault(); setRating(Math.min(5, value + 1)) }
                    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') { event.preventDefault(); setRating(Math.max(1, value - 1)) }
                  }}
                  aria-label={RATING_LABELS[value]}
                  aria-pressed={rating === value}
                >★</button>
              ))}
            </div>
            <span className="countzy-feedback-rating-label" aria-live="polite">{selectedRating ? RATING_LABELS[selectedRating] : 'No rating selected'}</span>
          </fieldset>

          <fieldset className="countzy-feedback-topics">
            <legend>What is this about? <span>Optional</span></legend>
            <div className="countzy-feedback-topic-list">
              {TOPICS.map(value => (
                <button key={value} type="button" className={category === value ? 'is-selected' : ''} onClick={() => setCategory(category === value ? '' : value)} aria-pressed={category === value}>{value}</button>
              ))}
            </div>
          </fieldset>

          <div className="countzy-feedback-field">
            <label htmlFor="countzy-feedback-message">Your feedback <span>Optional</span></label>
            <textarea id="countzy-feedback-message" value={message} onChange={event => setMessage(event.target.value.slice(0, 500))} maxLength={500} rows={4} placeholder="Tell us what you think or describe an issue..." />
            <div className="countzy-feedback-character-count" aria-live="polite">{message.length}/500</div>
          </div>

          <div className="countzy-feedback-field">
            <label htmlFor="countzy-feedback-email">Email address <span>Optional</span></label>
            <input id="countzy-feedback-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" />
            <small>Only add your email if you would like a reply.</small>
          </div>

          <p className="countzy-feedback-privacy"><span aria-hidden="true">🔒</span> Your editor and counter text is never included. Only the feedback and contact details you choose to submit are sent.</p>
          {error && <p className="countzy-feedback-error" role="alert">{error}</p>}
          <button className="countzy-feedback-submit" type="submit" disabled={sending}>
            {sending ? <><span className="countzy-feedback-spinner" aria-hidden="true" />Sending...</> : 'Send feedback'}
          </button>
          {!FEEDBACK_CONFIG.endpointUrl && <p className="countzy-feedback-local-note">Feedback sending is not connected yet. You can preview the form, but nothing is transmitted or saved.</p>}
        </form>
      </div>
    </section>
  )
}
