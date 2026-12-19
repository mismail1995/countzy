import React from 'react'

export default function LogoMark({ size = 36 }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="countzy-calc" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#countzy-calc)" />
      <rect x="10" y="7.5" width="20" height="25" rx="4.2" fill="none" stroke="#fff" strokeWidth="2.2" />
      <rect x="13.5" y="11" width="13" height="5.5" rx="1.5" fill="#DBEAFE" />
      <g fill="#fff">
        <rect x="13.5" y="20" width="3.5" height="3.5" rx="1" />
        <rect x="18.25" y="20" width="3.5" height="3.5" rx="1" />
        <rect x="23" y="20" width="3.5" height="3.5" rx="1" />
        <rect x="13.5" y="25.5" width="3.5" height="3.5" rx="1" />
        <rect x="18.25" y="25.5" width="3.5" height="3.5" rx="1" />
        <rect x="23" y="25.5" width="3.5" height="3.5" rx="1" />
      </g>
    </svg>
  )
}
