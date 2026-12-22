import React from 'react'

export default function ThemeToggle({ dark, onToggle, className = '' }) {
  return (
    <button
      type="button"
      className={`theme-toggle theme-name-button ${className}`.trim()}
      data-mode={dark ? 'dark' : 'light'}
      onClick={onToggle}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title="Switch between light and dark themes"
      aria-pressed={dark}
    >
      <span className="theme-slider-track" aria-hidden="true">
        <span className="theme-slider-thumb" data-mode={dark ? 'dark' : 'light'}>
          {dark ? (
            <svg className="theme-active-icon theme-active-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.7 8.7 0 1 0 20.2 15.1Z" />
            </svg>
          ) : (
            <svg className="theme-active-icon theme-active-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l-1.42-1.42m11.3-11.3 1.42-1.42" />
            </svg>
          )}
        </span>
      </span>
    </button>
  )
}
