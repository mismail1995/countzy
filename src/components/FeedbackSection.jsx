import { useState } from 'react'
import './FeedbackSection.css'

// Add VITE_FEEDBACK_ENDPOINT to the deployment environment when a real endpoint is ready.
const FEEDBACK_CONFIG = {
  endpointUrl: String(import.meta.env.VITE_FEEDBACK_ENDPOINT || '').trim(),
}

const TOPICS = ['Suggestion', 'Bug report', 'Praise', 'Other']
const RATINGS = [
  { value: 1, label: 'Needs work' },
  { value: 2, label: 'Could be better' },
  { value: 3, label: 'It was okay' },
  { value: 4, label: 'Really good' },
  { value: 5, label: 'Loved it!' },
]

export default function FeedbackSection() {
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [category, setCategory] = useState('')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')

  const activeRating = hoverRating || rating
  const ratingDescription = RATINGS.find(item => item.value === activeRating)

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
        const timeout = window.setTimeout(() => controller.abort(), 8000)
        try {
          const response = await fetch(FEEDBACK_CONFIG.endpointUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal,
          })
          if (!response.ok) throw new Error('Feedback service returned an error.')
          setConfirmation('sent')
        } finally {
          window.clearTimeout(timeout)
        }
      } else {
        // Keep the interaction useful without pretending that feedback was transmitted or saved.
        await new Promise(resolve => window.setTimeout(resolve, 650))
        setConfirmation('preview')
      }
    } catch (submitError) {
      setError(submitError?.name === 'AbortError'
        ? 'The request took too long. Please try again.'
        : 'We could not send your feedback. Please check your connection and try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="countzy-feedback-section" aria-labelledby="countzy-feedback-title">
      {confirmation ? (
        <div className="countzy-feedback-card countzy-feedback-confirmation" role="status" aria-live="polite">
          <div className="countzy-feedback-success-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none"><path d="m5 12.5 4.2 4.2L19 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <span className="countzy-feedback-eyebrow countzy-feedback-success-eyebrow">THANK YOU</span>
          <h2 id="countzy-feedback-title">Your voice makes Countzy better.</h2>
          <p>{confirmation === 'sent'
            ? 'Your feedback has been sent successfully. We appreciate you taking the time to help us improve.'
            : 'Thanks for taking a moment to share your thoughts. This preview was completed on your device; your response was not transmitted or stored.'}</p>
          <button className="countzy-feedback-submit" type="button" onClick={resetForm}>
            Send another response <span aria-hidden="true">↗</span>
          </button>
        </div>
      ) : (
        <div className="countzy-feedback-card">
          <div className="countzy-feedback-heading">
            <span className="countzy-feedback-eyebrow"><span className="countzy-feedback-eyebrow-dot" /> YOUR VOICE MATTERS</span>
            <div className="countzy-feedback-heading-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.7-3.1A7.5 7.5 0 1 1 20 11.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="m9 11.5 2 2 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
          </div>
          <h2 id="countzy-feedback-title">Help us make Countzy even better</h2>
          <p className="countzy-feedback-intro">A quick rating or a few words from you can make a real difference.</p>

          <form className="countzy-feedback-form" onSubmit={handleSubmit}>
            <fieldset className="countzy-feedback-rating">
              <legend>How was your experience? <span>OPTIONAL</span></legend>
              <div className="countzy-feedback-rating-row">
                <div className="countzy-feedback-stars" onMouseLeave={() => setHoverRating(0)}>
                  {RATINGS.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      className={value <= activeRating ? 'is-selected' : ''}
                      onMouseEnter={() => setHoverRating(value)}
                      onFocus={() => setHoverRating(value)}
                      onBlur={() => setHoverRating(0)}
                      onClick={() => setRating(value)}
                      onKeyDown={event => {
                        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
                          event.preventDefault()
                          const next = Math.min(5, value + 1)
                          setRating(next)
                          event.currentTarget.parentElement?.querySelectorAll('button')[next - 1]?.focus()
                        }
                        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
                          event.preventDefault()
                          const next = Math.max(1, value - 1)
                          setRating(next)
                          event.currentTarget.parentElement?.querySelectorAll('button')[next - 1]?.focus()
                        }
                      }}
                      aria-label={`${value} out of 5 stars, ${label}`}
                      aria-pressed={rating === value}
                    >★</button>
                  ))}
                </div>
                <span className={activeRating ? 'countzy-feedback-rating-badge is-active' : 'countzy-feedback-rating-badge'} aria-live="polite">
                  {ratingDescription ? `${activeRating}/5 · ${ratingDescription.label}` : 'Select a rating'}
                </span>
              </div>
            </fieldset>

            <fieldset className="countzy-feedback-topics">
              <legend>What would you like to tell us? <span>OPTIONAL</span></legend>
              <div className="countzy-feedback-topic-list">
                {TOPICS.map((value, index) => (
                  <button key={value} type="button" className={category === value ? 'is-selected' : ''} onClick={() => setCategory(category === value ? '' : value)} aria-pressed={category === value}>
                    <span className={`countzy-feedback-topic-icon topic-${index}`} aria-hidden="true">{['✦', '⌁', '♥', '•••'][index]}</span>{value}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="countzy-feedback-field">
              <div className="countzy-feedback-label-row">
                <label htmlFor="countzy-feedback-message">Your feedback <span>OPTIONAL</span></label>
                <span className="countzy-feedback-field-hint">Be as specific as you like</span>
              </div>
              <div className="countzy-feedback-textarea-wrap">
                <textarea id="countzy-feedback-message" value={message} onChange={event => setMessage(event.target.value.slice(0, 500))} maxLength={500} rows={4} placeholder="Share an idea, report a problem, or tell us what you love..." />
                <span className="countzy-feedback-character-count" aria-live="polite">{message.length} / 500</span>
              </div>
            </div>

            <div className="countzy-feedback-field">
              <div className="countzy-feedback-label-row">
                <label htmlFor="countzy-feedback-email">Email address <span>OPTIONAL</span></label>
                <span className="countzy-feedback-field-hint">Only if you'd like a reply</span>
              </div>
              <input id="countzy-feedback-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" />
            </div>

            <p className="countzy-feedback-privacy">
              <span className="countzy-feedback-lock" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none"><rect x="5" y="10" width="14" height="11" rx="2.2" stroke="currentColor" strokeWidth="1.7"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
              </span>
              <span><strong>Your writing stays yours.</strong> Your editor and counter text is never included. When sending is enabled, only this feedback, optional email, and basic page/browser details are submitted.</span>
            </p>
            {error && <p className="countzy-feedback-error" role="alert">{error}</p>}
            <button className="countzy-feedback-submit" type="submit" disabled={sending}>
              {sending ? <><span className="countzy-feedback-spinner" aria-hidden="true" />Sending your feedback...</> : <>Send feedback <span aria-hidden="true">↗</span></>}
            </button>
            {!FEEDBACK_CONFIG.endpointUrl && <p className="countzy-feedback-preview-note">Your response will be previewed on this device and won’t be sent or saved.</p>}
          </form>
        </div>
      )}
    </section>
  )
}
