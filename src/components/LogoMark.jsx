import React from 'react'

export default function LogoMark({ size = 36, className = '' }) {
  return <img className={className} src="/countzy-mark.svg" width={size} height={size} alt="" aria-hidden="true" />
}
