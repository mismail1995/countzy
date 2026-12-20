import React from 'react'
import { createRoot } from 'react-dom/client'
import MetaDescriptionChecker from './MetaDescriptionChecker.jsx'
import './meta-description-checker.css'

createRoot(document.getElementById('root')).render(
  <React.StrictMode><MetaDescriptionChecker /></React.StrictMode>
)
