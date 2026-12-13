import { useEffect, useState } from 'react'
import './FeedbackSection.css'

const API_URL = '/api/reviews'
const CATEGORIES = [
  { value: 'general', label: 'General feedback' },
  { value: 'word-counter', label: 'Word counter' },
  { value: 'document-reading', label: 'Document reading' },
  { value: 'other', label: 'Other' },
]

const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
}

function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(date)
}

export default function FeedbackSection() {
  const [reviews, setReviews] = useState([])
  const [summary, setSummary] = useState({ count: 0, average: 0 })
  const [loadingReviews, setLoadingReviews] = useState(true)
  const [reviewsAvailable, setReviewsAvailable] = useState(true)
  const [rating, setRating] = useState(0)
  const [category, setCategory] = useState('general')
  const [displayName, setDisplayName] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function loadReviews() {
      try {
        const response = await fetch(API_URL, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Reviews are not available.')
        const data = await response.json()
        if (!data?.ok || !Array.isArray(data.reviews)) throw new Error('Invalid review response.')
        setReviews(data.reviews)
        setSummary(data.summary || { count: 0, average: 0 })
        setReviewsAvailable(true)
      } catch (loadError) {
        if (loadError.name !== 'AbortError') setReviewsAvailable(false)
      } finally {
        if (!controller.signal.aborted) setLoadingReviews(false)
      }
    }
    loadReviews()
    return () => controller.abort()
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending || !reviewsAvailable) return
    setError('')
    const cleanMessage = message.trim()
    const cleanName = displayName.trim()

    if (!rating) {
      setError('Please select a star rating.')
      return
    }
    if (cleanMessage.length < 10 || cleanMessage.length > 2000) {
      setError('Please write between 10 and 2,000 characters.')
      return
    }
    if (cleanName.length > 40) {
      setError('Your name must be 40 characters or fewer.')
      return
    }

    setSending(true)
    const submitController = new AbortController()
    const submitTimeout = window.setTimeout(() => submitController.abort(), 20000)
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        signal: submitController.signal,
        body: JSON.stringify({
          rating,
          category,
          message: cleanMessage,
          displayName: cleanName,
          website,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) {
        throw new Error(data.message || 'Your review could not be submitted. Please try again later.')
      }
      setConfirmation('Your review has been received and is waiting for approval. It will only appear publicly after moderation.')
      setRating(0)
      setCategory('general')
      setDisplayName('')
      setMessage('')
      setWebsite('')
    } catch (submitError) {
      setError(submitError.name === 'AbortError'
        ? 'The request took too long. Please check your connection and try again.'
        : (submitError.message || 'We could not submit your review. Please try again.'))
    } finally {
      window.clearTimeout(submitTimeout)
      setSending(false)
    }
  }

  return (
    <section className="countzy-feedback-section" aria-labelledby="countzy-feedback-title">
      <div className="countzy-feedback-card">
        <div className="countzy-feedback-heading">
          <span className="countzy-feedback-eyebrow"><span className="countzy-feedback-eyebrow-dot" /> REAL VISITOR FEEDBACK</span>
          <div className="countzy-feedback-heading-mark" aria-hidden="true">★</div>
        </div>
        <h2 id="countzy-feedback-title">What do you think of Countzy?</h2>
        <p className="countzy-feedback-intro">Share an honest experience or suggestion. Every review is checked before it appears publicly.</p>

        <div className="countzy-review-summary" aria-live="polite">
          {loadingReviews ? (
            <span>Loading approved reviews…</span>
          ) : reviewsAvailable && summary.count > 0 ? (
            <>
              <strong>{Number(summary.average).toFixed(1)} / 5</strong>
              <span className="countzy-review-summary-stars" aria-label={`Average rating ${summary.average} out of 5`}>★★★★★</span>
              <span>{summary.count} approved {summary.count === 1 ? 'review' : 'reviews'}</span>
            </>
          ) : reviewsAvailable ? (
            <span>No approved reviews yet. Be the first to share genuine feedback.</span>
          ) : (
            <span>Reviews are not available yet. Please check back later.</span>
          )}
        </div>

        {reviews.length > 0 && (
          <div className="countzy-review-list" aria-label="Approved visitor reviews">
            {reviews.map(review => (
              <article className="countzy-review-item" key={review.id}>
                <div className="countzy-review-item-top">
                  <span className="countzy-review-stars" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span>
                  <time dateTime={review.created_at}>{formatDate(review.created_at)}</time>
                </div>
                <p>{review.message}</p>
                <span className="countzy-review-author">{review.display_name || 'Countzy visitor'}</span>
              </article>
            ))}
          </div>
        )}

        {confirmation ? (
          <div className="countzy-feedback-confirmation" role="status" aria-live="polite">
            <strong>Thank you for your feedback.</strong>
            <p>{confirmation}</p>
            <button className="countzy-feedback-submit" type="button" onClick={() => setConfirmation('')}>Submit another review</button>
          </div>
        ) : (
          <form className="countzy-feedback-form" onSubmit={handleSubmit}>
            <fieldset className="countzy-feedback-rating">
              <legend>Your rating <span>REQUIRED</span></legend>
              <div className="countzy-feedback-stars" role="group" aria-label="Choose a rating from one to five stars">
                {[1, 2, 3, 4, 5].map(value => (
                  <button
                    key={value}
                    type="button"
                    className={value <= rating ? 'is-selected' : ''}
                    onClick={() => setRating(value)}
                    aria-label={`${value} out of 5 stars`}
                    aria-pressed={rating === value}
                  ><span className={value <= rating ? 'countzy-feedback-star-glyph is-selected' : 'countzy-feedback-star-glyph'}>{value <= rating ? '★' : '☆'}</span></button>
                ))}
              </div>
              <span className={`countzy-feedback-rating-badge${rating ? ' is-active' : ''}`} aria-live="polite">
                {rating ? RATING_LABELS[rating] : 'Select a rating'}
              </span>
            </fieldset>

            <div className="countzy-feedback-field">
              <label htmlFor="countzy-review-category">What is your feedback about?</label>
              <select id="countzy-review-category" value={category} onChange={event => setCategory(event.target.value)}>
                {CATEGORIES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>

            <div className="countzy-feedback-field">
              <label htmlFor="countzy-review-message">Your review <span>10–2,000 characters</span></label>
              <div className="countzy-feedback-textarea-wrap">
                <textarea id="countzy-review-message" value={message} onChange={event => setMessage(event.target.value.slice(0, 2000))} minLength={10} maxLength={2000} rows={4} required placeholder="Tell other visitors about your real experience with Countzy…" />
                <span className="countzy-feedback-character-count" aria-live="polite">{message.length} / 2,000</span>
              </div>
            </div>

            <div className="countzy-feedback-field">
              <label htmlFor="countzy-review-name">Display name <span>OPTIONAL</span></label>
              <input id="countzy-review-name" value={displayName} onChange={event => setDisplayName(event.target.value.slice(0, 40))} maxLength={40} autoComplete="name" placeholder="Your name or leave blank" />
            </div>

            <div className="countzy-review-honeypot" aria-hidden="true">
              <label htmlFor="countzy-review-website">Leave this field empty</label>
              <input id="countzy-review-website" tabIndex={-1} autoComplete="off" value={website} onChange={event => setWebsite(event.target.value)} />
            </div>

            <p className="countzy-feedback-privacy"><strong>Your privacy matters.</strong> We do not ask for your email or store your IP address or browser fingerprint. Reviews are held for moderation and only approved reviews are displayed.</p>
            {error && <p className="countzy-feedback-error" role="alert">{error}</p>}
            <button className="countzy-feedback-submit" type="submit" disabled={sending || !reviewsAvailable} aria-busy={sending}>
              {sending ? <><span className="countzy-feedback-spinner" aria-hidden="true" />Submitting review…</> : reviewsAvailable ? <>Submit review <span aria-hidden="true">↗</span></> : 'Review service unavailable'}
            </button>
            {!reviewsAvailable && <p className="countzy-feedback-preview-note" role="status">The review service is temporarily unavailable, so reviews cannot be submitted right now. Please check back later.</p>}
          </form>
        )}
      </div>
    </section>
  )
}
