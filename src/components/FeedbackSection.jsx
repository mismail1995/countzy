import { useRef, useState } from 'react'
import './FeedbackSection.css'

const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']
const cooldownKey = 'countzy-feedback-last-sent'

function LockIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></svg>}
function StarIcon({filled}){return <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false"><path d="m16 3.5 3.85 7.8 8.6 1.25-6.22 6.06 1.47 8.56L16 23.13l-7.7 4.04 1.47-8.56-6.22-6.06 8.6-1.25L16 3.5Z" fill={filled?'#F59E0B':'none'} stroke={filled?'#F59E0B':'#B6C4DB'} strokeWidth="1.7" strokeLinejoin="round"/></svg>}

export default function FeedbackSection(){
  const key=import.meta.env.VITE_WEB3FORMS_KEY
  const [rating,setRating]=useState(0),[hover,setHover]=useState(0),[topic,setTopic]=useState(''),[message,setMessage]=useState(''),[email,setEmail]=useState(''),[error,setError]=useState(''),[sending,setSending]=useState(false),[sent,setSent]=useState(false),[honeypot,setHoneypot]=useState('')
  const stars=useRef([])
  const shown=hover||rating
  function onStarKey(event,value){
    let next=value
    if(event.key==='ArrowRight'||event.key==='ArrowUp')next=Math.min(5,value+1)
    else if(event.key==='ArrowLeft'||event.key==='ArrowDown')next=Math.max(1,value-1)
    else if(event.key==='Home')next=1
    else if(event.key==='End')next=5
    else return
    event.preventDefault();setRating(next);setHover(0);stars.current[next-1]?.focus()
  }
  async function submit(event){
    event.preventDefault();setError('')
    if(honeypot)return
    if(!key)return
    if(!rating&&!message.trim()){setError('Please choose a rating or write a short message.');return}
    if(email.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())){setError('Please enter a valid email address, or leave it blank.');return}
    try{const last=Number(localStorage.getItem(cooldownKey)||0);if(last&&Date.now()-last<60000){setError('Thanks for your feedback. Please wait 60 seconds before sending again.');return}}catch{}
    setSending(true)
    try{
      const response=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({access_key:key,subject:'Countzy feedback',rating:rating?String(rating):'',topic,message:message.trim(),email:email.trim(),page:window.location.href,botcheck:''})})
      const data=await response.json()
      if(!response.ok||!data.success)throw new Error('Send failed')
      try{localStorage.setItem(cooldownKey,String(Date.now()))}catch{}
      setSent(true)
    }catch{setError('Could not send. Please try again.')}finally{setSending(false)}
  }
  function another(){setRating(0);setHover(0);setTopic('');setMessage('');setEmail('');setError('');setHoneypot('');setSent(false)}
  return <section className="countzy-feedback-section" aria-labelledby="countzy-feedback-title"><div className="countzy-feedback-card">
    {!sent?<><div className="countzy-feedback-heading"><span className="countzy-feedback-pill">FEEDBACK</span><h2 id="countzy-feedback-title">Was Countzy helpful?</h2><p>Tell us what works and what we can improve. It takes less than a minute.</p></div>
      <form className="countzy-feedback-form" onSubmit={submit} noValidate>
        <fieldset className="countzy-feedback-rating"><legend>How would you rate your experience?</legend><div className="countzy-feedback-stars" role="radiogroup" aria-label="Rate Countzy">
          {[1,2,3,4,5].map(n=><button key={n} ref={el=>stars.current[n-1]=el} type="button" role="radio" aria-checked={rating===n} aria-label={n===5?'5 stars':n+' star'} tabIndex={rating===n||(!rating&&n===1)?0:-1} className="countzy-feedback-star" onClick={()=>{setRating(n);setHover(0)}} onKeyDown={e=>onStarKey(e,n)} onMouseEnter={()=>setHover(n)} onMouseLeave={()=>setHover(0)} onFocus={()=>setHover(0)}><StarIcon filled={n<=shown}/></button>)}
        </div><p className="countzy-feedback-rating-label" aria-live="polite">{shown?labels[shown]:'Select a rating (optional)'}</p></fieldset>
        <fieldset className="countzy-feedback-topics"><legend>Topic <span>Optional</span></legend><div className="countzy-feedback-chips">{['Suggestion','Bug report','Other'].map(t=><button type="button" key={t} className={topic===t?'active':''} aria-pressed={topic===t} onClick={()=>setTopic(topic===t?'':t)}>{t}</button>)}</div></fieldset>
        <label className="countzy-feedback-field"><span>Message <small>Optional</small></span><textarea value={message} onChange={e=>setMessage(e.target.value.slice(0,500))} maxLength={500} minLength={0} placeholder="What can we improve?"/><span className="countzy-feedback-count">{message.length}/500</span></label>
        <label className="countzy-feedback-field"><span>Email (only if you want a reply)</span><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"/></label>
        <label className="countzy-feedback-honeypot" aria-hidden="true">Leave empty<input name="botcheck" tabIndex="-1" autoComplete="off" value={honeypot} onChange={e=>setHoneypot(e.target.value)}/></label>
        <div className="countzy-feedback-privacy"><LockIcon/><span>Your counter text is never sent. Only what you type in this form is shared with us.</span></div>
        {!key&&<p className="countzy-feedback-config" role="status">Feedback is not available right now.</p>}
        {error&&<p className="countzy-feedback-error" role="alert">{error}</p>}
        <button className="countzy-feedback-submit" type="submit" disabled={!key||sending}>{sending?'Sending...':'Send feedback'}</button>
      </form></>:<div className="countzy-feedback-success" role="status"><span className="countzy-feedback-success-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7"/></svg></span><h2>Thank you! Your feedback was sent.</h2><button type="button" onClick={another}>Send another</button></div>}
  </div></section>
}
