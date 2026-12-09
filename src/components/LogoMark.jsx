import React from 'react'

export default function LogoMark({ size = 36 }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="cz-g" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2563EB" />
          <stop offset="1" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#cz-g)" />
      <path d="M26.9 14.2A9 9 0 1 0 26.9 25.8" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <rect x="29.75" y="15" width="3.5" height="10" rx="1.75" fill="#fff" fillOpacity="0.92" />
    </svg>
  )
}
