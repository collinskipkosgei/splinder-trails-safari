import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'

type ItineraryDay = {
  day: number
  destination: string
  activities: string
  notes: string
}

type SafariPlan = {
  dailyItinerary: ItineraryDay[]
  destinations: string[]
  startDate: string
  dateFlexibility: string
  durationDays: string
  adults: string
  children: string
  childAges: string
  routeIdeas: string
  accommodation: string
  roomSetup: string
  mealPlan: string
  transport: string
  activities: string[]
  budget: string
  currency: string
  occasion: string
  dietary: string
  accessibility: string
  customRequests: string
  name: string
  email: string
  phone: string
}

const initialPlan: SafariPlan = {
  dailyItinerary: [],
  destinations: [],
  startDate: '',
  dateFlexibility: 'Flexible by a few days',
  durationDays: '5 days',
  adults: '2',
  children: '0',
  childAges: '',
  routeIdeas: '',
  accommodation: 'Comfort lodges and tented camps',
  roomSetup: 'One double room',
  mealPlan: 'Full board',
  transport: 'Private 4x4 safari vehicle with driver-guide',
  activities: [],
  budget: '',
  currency: 'KES',
  occasion: 'Leisure holiday',
  dietary: '',
  accessibility: '',
  customRequests: '',
  name: '',
  email: '',
  phone: ''
}

const destinationOptions = [
  'Maasai Mara',
  'Amboseli',
  'Tsavo East',
  'Tsavo West',
  'Lake Nakuru',
  'Lake Naivasha',
  'Samburu',
  'Ol Pejeta',
  'Other / recommend a destination'
]

const activityOptions = [
  'Game drives',
  'Guided nature walks (where permitted)',
  'Birdwatching',
  'Wildlife photography',
  'Hot-air balloon safari',
  'Cultural community visit',
  'Sundowner experience',
  'Bush dining',
  'Hiking',
  'Boat ride',
  'Relaxation at the lodge'
]

export default function CustomSafariPlanner({
  initialSafari,
  onClose
}: {
  initialSafari: string
  onClose: () => void
}) {
  const [step, setStep] = useState(0)
  const [plan, setPlan] = useState<SafariPlan>(initialPlan)
  const [submitting, setSubmitting] = useState(false)
  const [submissionId] = useState(() => globalThis.crypto.randomUUID())
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [guestLink, setGuestLink] = useState('')

  function update<K extends keyof SafariPlan>(key: K, value: SafariPlan[K]) {
    setPlan(current => ({ ...current, [key]: value }))
  }

  function toggle(key: 'destinations' | 'activities', value: string) {
    const current = plan[key]
    update(
      key,
      (current.includes(value)
        ? current.filter(item => item !== value)
        : [...current, value]) as SafariPlan[typeof key]
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    const travellers = `${plan.adults} adults, ${plan.children} children`
    const message = [
      `Duration: ${plan.durationDays}`,
      `Travel date flexibility: ${plan.dateFlexibility}`,
      `Route ideas: ${plan.routeIdeas}`,
      `Dietary needs: ${plan.dietary}`,
      `Accessibility: ${plan.accessibility}`,
      `Special requests: ${plan.customRequests}`
    ].filter(Boolean).join('\n')

    const payload = {
      submissionId,
      name: plan.name,
      email: plan.email,
      phone: plan.phone,
      safari: initialSafari,
      travelDate: plan.startDate,
      travellers,
      message,
      safariPlan: plan
    }

    try {
      const api = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
      const response = await fetch(`${api}/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Could not send your safari request. Please try again.')
      }
      setGuestLink(data.developmentGuestLink || '')
      setSubmitted(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your safari request. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const steps = ['Your safari', 'Stay & transport', 'Experiences', 'Your details']
  const durationText = plan.durationDays
  const dayCount = durationText === "8–10 days" ? 8
    : durationText === "11–14 days" ? 11
    : durationText === "More than 14 days" ? 15
    : durationText === "Recommend a duration" ? 5
    : Number.parseInt(durationText, 10) || 5

  function updateItineraryDay(index: number, key: keyof ItineraryDay, value: string) {
    const days = Array.from({ length: dayCount }, (_, i) =>
      plan.dailyItinerary[i] || {
        day: i + 1,
        destination: "",
        activities: "",
        notes: ""
      }
    )
    days[index] = { ...days[index], [key]: value }
    update("dailyItinerary", days)
  }


  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <div className="booking-modal planner-modal" role="dialog" aria-modal="true" aria-labelledby="planner-title">
        <button className="modal-close" onClick={onClose} aria-label="Close planner"><X /></button>

        {!submitted ? (
          <>
            <div className="section-kicker">YOUR JOURNEY, YOUR WAY</div>
            <h2 id="planner-title">Create your <em>safari.</em></h2>
            <p className="modal-intro">
              Tell us what your ideal Kenya safari looks like. Choose from the options
              or add your own requests. Our team will prepare a personalised itinerary
              and quotation for you.
            </p>

            <div className="planner-progress">
              <div className="planner-progress-track"><span style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
              <div className="planner-step-label">
                <span>STEP {step + 1} OF {steps.length}</span>
                <strong>{steps[step]}</strong>
              </div>
              <div className="planner-step-dots">
                {steps.map((label, index) => (
                  <button
                    type="button"
                    key={label}
                    className={index === step ? 'active' : index < step ? 'complete' : ''}
                    onClick={() => index < step && setStep(index)}
                    aria-label={`Go to ${label}`}
                  />
                ))}
              </div>
            </div>

            <form onSubmit={submit}>
              {step === 0 && (
                <div className="planner-section">
                  <h3>Where would you like to go?</h3>
                  <p className="planner-help">Choose one or more destinations. You can also ask us to recommend a route.</p>
                  <div className="planner-choice-grid">
                    {destinationOptions.map(destination => (
                      <label className="planner-check" key={destination}>
                        <input
                          type="checkbox"
                          checked={plan.destinations.includes(destination)}
                          onChange={() => toggle('destinations', destination)}
                        />
                        <span>{destination}</span>
                      </label>
                    ))}
                  </div>

                  <div className="form-row">
                    <label>Preferred start date<input type="date" value={plan.startDate} onChange={e => update('startDate', e.target.value)} /></label>
                    <label>Date flexibility
                      <select value={plan.dateFlexibility} onChange={e => update('dateFlexibility', e.target.value)}>
                        <option>Fixed dates</option>
                        <option>Flexible by a few days</option>
                        <option>Flexible by a few weeks</option>
                        <option>Not decided yet</option>
                      </select>
                    </label>
                  </div>

                  <div className="form-row">
                    <label>How long would you like to travel?
                      <select value={plan.durationDays} onChange={e => update('durationDays', e.target.value)}>
                        <option>2 days</option><option>3 days</option><option>4 days</option>
                        <option>5 days</option><option>6 days</option><option>7 days</option>
                        <option>8–10 days</option><option>11–14 days</option><option>More than 14 days</option>
                        <option>Recommend a duration</option>
                      </select>
                    </label>
                    <label>Safari type
                      <input value={initialSafari} readOnly />
                    </label>
                  </div>

                  <label>Places or route you have in mind
                    <textarea rows={3} value={plan.routeIdeas} onChange={e => update('routeIdeas', e.target.value)} placeholder="For example: Nairobi → Amboseli → Maasai Mara, or let us suggest the best route..." />
                  </label>
                </div>
              )}

              {step === 1 && (
                <div className="planner-section">
                  <h3>Who is travelling?</h3>
                  <p className="planner-help">Include children so we can plan suitable accommodation and activities.</p>
                  <div className="form-row">
                    <label>Adults
                      <select value={plan.adults} onChange={e => update('adults', e.target.value)}>
                        {Array.from({ length: 20 }, (_, i) => String(i + 1)).map(n => <option key={n}>{n}</option>)}
                      </select>
                    </label>
                    <label>Children
                      <select value={plan.children} onChange={e => update('children', e.target.value)}>
                        {Array.from({ length: 11 }, (_, i) => String(i)).map(n => <option key={n}>{n}</option>)}
                      </select>
                    </label>
                  </div>
                  <label>Children's ages (if applicable)
                    <input value={plan.childAges} onChange={e => update('childAges', e.target.value)} placeholder="e.g. 5 and 9 years" />
                  </label>

                  <h3>Where would you like to stay?</h3>
                  <label>Accommodation preference
                    <select value={plan.accommodation} onChange={e => update('accommodation', e.target.value)}>
                      <option>Budget camps and hotels</option>
                      <option>Comfort lodges and tented camps</option>
                      <option>Luxury lodges and camps</option>
                      <option>Ultra-luxury / exclusive stays</option>
                      <option>Camping</option>
                      <option>A mix of accommodation types</option>
                      <option>Recommend what suits my budget</option>
                    </select>
                  </label>
                  <div className="form-row">
                    <label>Room arrangement
                      <select value={plan.roomSetup} onChange={e => update('roomSetup', e.target.value)}>
                        <option>One double room</option>
                        <option>Twin room</option>
                        <option>Single rooms</option>
                        <option>Family room</option>
                        <option>Multiple rooms</option>
                        <option>Not sure yet</option>
                      </select>
                    </label>
                    <label>Meal plan
                      <select value={plan.mealPlan} onChange={e => update('mealPlan', e.target.value)}>
                        <option>Breakfast only</option>
                        <option>Half board</option>
                        <option>Full board</option>
                        <option>All inclusive</option>
                        <option>Flexible / advise me</option>
                      </select>
                    </label>
                  </div>

                  <h3>How would you like to travel?</h3>
                  <label>Transport preference
                    <select value={plan.transport} onChange={e => update('transport', e.target.value)}>
                      <option>Private 4x4 safari vehicle with driver-guide</option>
                      <option>Shared safari vehicle</option>
                      <option>Private vehicle and domestic flights</option>
                      <option>Domestic flights between destinations</option>
                      <option>Self-drive (subject to suitability)</option>
                      <option>Airport transfers only</option>
                      <option>Recommend the best option</option>
                    </select>
                  </label>
                </div>
              )}

              {step === 2 && (
                <div className="planner-section">
                  <h3>What would you love to experience?</h3>
                  <p className="planner-help">Select as many activities as you like. We'll confirm availability and suitability when preparing your itinerary.</p>
                  <div className="planner-choice-grid">
                    {activityOptions.map(activity => (
                      <label className="planner-check" key={activity}>
                        <input
                          type="checkbox"
                          checked={plan.activities.includes(activity)}
                          onChange={() => toggle('activities', activity)}
                        />
                        <span>{activity}</span>
                      </label>
                    ))}
                  </div>

                  <h3>Your preferred day-by-day itinerary</h3>
                  <p className="planner-help">Share your ideas for each day. You can leave any details blank and our team will complete the itinerary.</p>
                  <div className="planner-days">
                    {Array.from({ length: dayCount }, (_, index) => {
                      const day = plan.dailyItinerary[index] || {
                        day: index + 1,
                        destination: "",
                        activities: "",
                        notes: ""
                      }
                      return (
                        <div className="planner-day" key={index}>
                          <h4>Day {index + 1}</h4>
                          <label>Destination or location
                            <input value={day.destination} onChange={e => updateItineraryDay(index, "destination", e.target.value)} placeholder="e.g. Maasai Mara" />
                          </label>
                          <label>What would you like to do?
                            <input value={day.activities} onChange={e => updateItineraryDay(index, "activities", e.target.value)} placeholder="e.g. Morning and afternoon game drives" />
                          </label>
                          <label>Additional notes
                            <textarea rows={2} value={day.notes} onChange={e => updateItineraryDay(index, "notes", e.target.value)} placeholder="Any preferences for this day..." />
                          </label>
                        </div>
                      )
                    })}
                  </div>

                  <h3>Budget and travel style</h3>
                  <div className="form-row">
                    <label>Approximate budget per person
                      <select value={plan.budget} onChange={e => update('budget', e.target.value)}>
                        <option value="">Not decided</option>
                        <option>Below 50,000</option>
                        <option>50,000–100,000</option>
                        <option>100,000–200,000</option>
                        <option>200,000–350,000</option>
                        <option>350,000–500,000</option>
                        <option>Above 500,000</option>
                        <option>Recommend based on my plans</option>
                      </select>
                    </label>
                    <label>Budget currency
                      <select value={plan.currency} onChange={e => update('currency', e.target.value)}>
                        <option>KES</option><option>USD</option><option>EUR</option><option>GBP</option>
                      </select>
                    </label>
                  </div>
                  <label>What is the occasion?
                    <select value={plan.occasion} onChange={e => update('occasion', e.target.value)}>
                      <option>Leisure holiday</option>
                      <option>Honeymoon</option>
                      <option>Anniversary</option>
                      <option>Birthday</option>
                      <option>Family holiday</option>
                      <option>Friends / group trip</option>
                      <option>Photography trip</option>
                      <option>Corporate / team trip</option>
                      <option>Other</option>
                    </select>
                  </label>
                  <label>Dietary requirements or meal preferences
                    <textarea rows={2} value={plan.dietary} onChange={e => update('dietary', e.target.value)} placeholder="e.g. vegetarian, vegan, allergies, halal..." />
                  </label>
                  <label>Accessibility, mobility or other needs
                    <textarea rows={2} value={plan.accessibility} onChange={e => update('accessibility', e.target.value)} placeholder="Tell us about any arrangements that may help make your trip comfortable." />
                  </label>
                  <label>Anything else you would like included?
                    <textarea rows={3} value={plan.customRequests} onChange={e => update('customRequests', e.target.value)} placeholder="Special arrangements, preferred lodges, transfers, activities, surprises or anything not listed above..." />
                  </label>
                </div>
              )}

              {step === 3 && (
                <div className="planner-section">
                  <h3>Where can we reach you?</h3>
                  <p className="planner-help">We'll use these details to discuss your itinerary, availability and itemised quotation.</p>
                  <label>Your full name<input required value={plan.name} onChange={e => update('name', e.target.value)} placeholder="Full name" /></label>
                  <div className="form-row">
                    <label>Email address<input required type="email" value={plan.email} onChange={e => update('email', e.target.value)} placeholder="you@example.com" /></label>
                    <label>Phone / WhatsApp<input value={plan.phone} onChange={e => update('phone', e.target.value)} placeholder="+254 ..." /></label>
                  </div>

                  <div className="planner-review">
                    <h4>Your safari request</h4>
                    <p><strong>Destinations:</strong> {plan.destinations.length ? plan.destinations.join(', ') : 'Open to recommendations'}</p>
                    <p><strong>Travel party:</strong> {plan.adults} adults, {plan.children} children</p>
                    <p><strong>Duration:</strong> {plan.durationDays}</p>
                    <p><strong>Accommodation:</strong> {plan.accommodation}</p>
                    <p><strong>Transport:</strong> {plan.transport}</p>
                    <p><strong>Activities:</strong> {plan.activities.length ? plan.activities.join(', ') : 'To be discussed'}</p>
                    <p><strong>Budget:</strong> {plan.budget ? `${plan.currency} ${plan.budget}` : 'To be discussed'}</p>
                  </div>
                  <p className="planner-disclaimer">This is a planning enquiry, not a confirmed reservation. Our team will check availability, park fees, accommodation, transport and activity costs before sending your personalised itinerary and quotation. No payment is due with this request.</p>
                </div>
              )}

              {error && <p role="alert" className="form-error">{error}</p>}

              <div className="planner-actions">
                {step > 0 ? (
                  <button className="planner-back" type="button" onClick={() => setStep(current => current - 1)}>
                    <ArrowLeft size={16} /> Back
                  </button>
                ) : <span />}
                {step < 3 ? (
                  <button className="button button-dark" type="button" onClick={() => setStep(current => current + 1)}>
                    Continue <ArrowRight size={17} />
                  </button>
                ) : (
                  <button className="button button-dark" type="submit" disabled={submitting}>
                    {submitting ? 'Sending request…' : 'Send safari request'} <ArrowRight size={17} />
                  </button>
                )}
              </div>
            </form>
          </>
        ) : (
          <div className="success-state">
            <span className="success-icon"><Check size={26} /></span>
            <h2>Thank you!</h2>
            <p>Your custom safari request has been received. Our team will review your preferences and contact you with the next steps and a personalised quotation.</p>
            {guestLink && <p><a href={guestLink} target="_blank" rel="noreferrer">Open your inquiry message</a></p>}
            <button className="button button-dark" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  )
}
