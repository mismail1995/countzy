import SharedFooter from './components/SharedFooter.jsx'
import { useMemo, useState } from 'react'
import { countSeoCharacters, countSeoWords } from './seoCharacterUtils.js'
import ThemeToggle from './components/ThemeToggle.jsx'

const PLATFORMS = {
  instagram: {
    label: 'Instagram Caption',
    limit: 2200,
    guide: 'A commonly documented caption limit is 2,200 characters. Instagram’s own composer is the final check.',
    note: 'Hashtags, mentions, emoji and line breaks are part of the caption.',
  },
  linkedin: {
    label: 'LinkedIn Post',
    limit: 3000,
    guide: 'LinkedIn posts can contain up to 3,000 characters.',
    note: 'The post text, spaces, hashtags and mentions share the same limit.',
  },
  x: {
    label: 'X Post',
    limit: 280,
    guide: 'A standard X post is commonly limited to 280 weighted units.',
    note: 'This tool shows visible characters, not X’s weighted count. Links, emoji and some scripts are counted differently by X.',
    approximate: true,
  },
  threads: {
    label: 'Threads Post',
    limit: 500,
    guide: 'A standard Threads text post is commonly limited to 500 characters.',
    note: 'Platform handling of links and emoji can differ from a simple visible-character count.',
  },
  tiktok: {
    label: 'TikTok Caption',
    limit: 2200,
    guide: '2,200 is a commonly documented limit for the TikTok publishing API caption field.',
    note: 'The in-app composer may apply different rules. Check the final caption in TikTok.',
  },
  general: {
    label: 'General Text',
    limit: null,
    guide: 'No platform limit is applied in this mode.',
    note: 'Use this mode to count any social post, comment or draft.',
  },
}

function SocialMediaCharacterCounter() {
  const [platform, setPlatform] = useState('instagram')
  const [value, setValue] = useState('')
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const [menuOpen, setMenuOpen] = useState(false)
  const settings = PLATFORMS[platform]
  const metrics = useMemo(() => ({
    characters: countSeoCharacters(value),
    words: countSeoWords(value),
    charactersNoSpaces: countSeoCharacters(value.replace(/\s/gu, '')),
  }), [value])
  const remaining = settings.limit === null ? null : settings.limit - metrics.characters
  const overLimit = remaining !== null && remaining < 0
  const status = !value ? 'Ready when you are' : settings.limit === null ? 'No platform limit' : overLimit ? 'Above the reference limit' : 'Within the reference limit'
  const percent = settings.limit === null ? 0 : Math.min(100, metrics.characters / settings.limit * 100)

  async function copyText() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setMessage('Text copied to clipboard.')
    } catch {
      setCopied(false)
      setMessage('Copy was unavailable. Please select and copy the text manually.')
    }
  }

  function clearText() {
    setValue('')
    setCopied(false)
    setMessage('')
  }

  function changePlatform(nextPlatform) {
    setPlatform(nextPlatform)
    setCopied(false)
    setMessage('')
  }

  function toggleTheme() {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    document.documentElement.dataset.mood = next ? 'velvet-night-clay' : 'cloud-frost'
    try { localStorage.setItem('countzy-theme', next ? 'dark' : 'light'); localStorage.setItem('countzy-mood', next ? 'velvet-night-clay' : 'cloud-frost') } catch {}
  }

  return (
    <div className="smc-shell">
      <header className="smc-header">
        <a className="smc-brand" href="/" aria-label="Countzy home"><span className="smc-mark">C</span> Countzy</a>
        <button className="smc-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="smc-main-navigation" onClick={() => setMenuOpen(open => !open)}><span></span><span></span><span></span></button>
        <nav id="smc-main-navigation" className={menuOpen ? 'smc-nav-open' : ''} aria-label="Main navigation" onClick={() => setMenuOpen(false)}>
          <a href="/">Word Counter</a>
          <a href="/character-counter/">Character Counter</a>
          <a href="/seo-character-counter/">SEO Character Counter</a>
          <a href="/meta-description-checker/">Meta Description Checker</a>
          <a href="/read-time-calculator/">Reading Time</a>
        </nav>
        <ThemeToggle dark={dark} onToggle={toggleTheme} />
      </header>

      <main className="smc-main">
        <p className="smc-eyebrow">FREE SOCIAL & WRITING TOOL</p>
        <h1>Social Media Character Counter</h1>
        <p className="smc-intro">Check the length of a social media caption or post before publishing. Choose a platform to see its commonly used text limit, live character and word counts, and how much room remains.</p>

        <section className="smc-card" aria-labelledby="smc-editor-heading">
          <div className="smc-card-heading">
            <div><h2 id="smc-editor-heading">Choose your platform</h2><p>Your counts update instantly as you type or paste.</p></div>
            <span className="smc-live">LIVE COUNTER</span>
          </div>

          <div className="smc-platforms" role="group" aria-label="Social media platform">
            {Object.entries(PLATFORMS).map(([key, item]) => (
              <button key={key} type="button" aria-pressed={platform === key} className={platform === key ? 'active' : ''} onClick={() => changePlatform(key)}>{item.label}</button>
            ))}
          </div>

          <label className="smc-label" htmlFor="social-media-input">{settings.label}</label>
          <textarea id="social-media-input" dir="auto" rows="6" maxLength="20000" value={value} onChange={event => { setValue(event.target.value); setCopied(false); setMessage('') }} placeholder="Write or paste your social media text here..." />

          <div className="smc-stats" aria-live="polite">
            <div><strong>{metrics.characters.toLocaleString('en-US')}</strong><span>Characters</span></div>
            <div><strong>{metrics.words.toLocaleString('en-US')}</strong><span>Words</span></div>
            <div><strong>{remaining === null ? '—' : Math.abs(remaining).toLocaleString('en-US')}</strong><span>{remaining === null ? 'Platform limit' : overLimit ? 'Characters over' : 'Characters left'}</span></div>
          </div>

          <div className="smc-status">
            <span className={overLimit ? 'smc-dot smc-warning' : 'smc-dot'} aria-hidden="true"></span>
            <strong>{status}</strong>
            <span>{settings.guide}</span>
          </div>
          {settings.limit !== null && <div className="smc-progress" role="progressbar" aria-label={settings.label + ' visible character usage'} aria-valuemin="0" aria-valuemax={settings.limit} aria-valuenow={Math.min(metrics.characters, settings.limit)}><span className={overLimit ? 'over' : ''} style={{ width: percent + '%' }} /></div>}
          {settings.approximate && <p className="smc-warning-note">Important: this is a visible-character estimate only. X uses a weighted counting system, so this result cannot guarantee that a post will fit.</p>}
          <p className="smc-note">{settings.note}</p>

          <div className="smc-actions">
            <button type="button" onClick={copyText} disabled={!value.trim()}>{copied ? 'Copied' : 'Copy text'}</button>
            <button type="button" className="smc-secondary" onClick={clearText} disabled={!value}>Clear</button>
          </div>
          <p className="smc-message" role="status" aria-live="polite">{message}</p>
        </section>

        <section className="smc-info">
          <h2>How to use the social media character counter</h2>
          <ol>
            <li>Choose the social platform or General Text mode.</li>
            <li>Type or paste your caption or post into the editor.</li>
            <li>Review the character count, word count and remaining space.</li>
            <li>Edit your text, then copy it when you are ready to publish.</li>
          </ol>

          <h2>Do all social platforms count characters the same way?</h2>
          <p>No. A basic character count is useful for planning, but platforms can apply different rules to emoji, links, combined Unicode characters, line breaks and other text. X, for example, uses weighted counting rather than a simple visible-character total. Treat the figures here as a writing guide and use the destination app’s composer as the final authority before publishing.</p>

          <h2>Common social media post limits</h2>
          <p>The platform values shown in this tool are commonly documented reference limits for standard posts or captions. Some figures depend on a platform API or publishing method, and limits can change. A platform may also display only the opening part of a long caption in a feed even when the full text is accepted.</p>

          <h2>Frequently asked questions</h2>
          <h3>Does this tool calculate X weighted characters?</h3>
          <p>No. It counts visible Unicode characters. X uses a weighted system for URLs, emoji and some scripts, so check your post in X before publishing.</p>
          <h3>Are the Instagram and LinkedIn limits guaranteed?</h3>
          <p>No. The values are commonly used references and platform rules can change. The Instagram or LinkedIn composer is the final check for your account and post type.</p>
          <h3>Does Countzy save my social media text?</h3>
          <p>The counter processes your text in your browser and does not submit it to a Countzy server. Copying uses your browser’s clipboard permission.</p>
        </section>
      </main>

      <SharedFooter />
    </div>
  )
}

export default SocialMediaCharacterCounter
