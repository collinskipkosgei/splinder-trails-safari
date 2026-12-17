import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, MessageCircle, Send, ShieldCheck } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

type Reply = {
  message: string
  senderName: string
  createdAt: string
}

type ItineraryDay = {
  day?: number
  destination?: string
  activities?: string
  accommodation?: string
  notes?: string
  estimatedCost?: number | string
}

type AdminItinerary = {
  currency?: string
  totalEstimate?: number | string
  days?: ItineraryDay[]
}

type Enquiry = {
  id: string
  name: string
  safari: string
  travelDate: string | null
  travellers: string
  message: string
  status: string
  replies: Reply[]
  createdAt: string
  adminItinerary?: AdminItinerary | null
  itineraryStatus?: string
}

export default function GuestEnquiryPage({ token }: { token: string }) {
  const [enquiry, setEnquiry] = useState<Enquiry | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sendError, setSendError] = useState('')

  useEffect(() => {
    document.title = 'Your Safari Conversation | Splinder Safaris'
    const meta = document.createElement('meta')
    meta.name = 'referrer'
    meta.content = 'no-referrer'
    document.head.appendChild(meta)

    let active = true

    async function loadEnquiry() {
      try {
        const response = await fetch(
          `${API}/guest-enquiries/${encodeURIComponent(token)}`,
          { cache: 'no-store' }
        )
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'This conversation link is invalid or has expired.')
        }

        if (active) setEnquiry(data.enquiry)
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load this conversation.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadEnquiry()

    return () => {
      active = false
      document.head.removeChild(meta)
    }
  }, [token])

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!message.trim()) return

    setSending(true)
    setSendError('')

    try {
      const response = await fetch(
        `${API}/guest-enquiries/${encodeURIComponent(token)}/replies`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: message.trim() }),
          cache: 'no-store'
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not send your message.')
      }

      setEnquiry(data.enquiry)
      setMessage('')
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not send your message.')
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="guest-page">
      <header className="guest-header">
        <a href="/" className="guest-brand">SAVANNA <span>TRAILS</span></a>
        <span className="guest-secure"><ShieldCheck size={16} /> Private conversation</span>
      </header>

      <section className="guest-content">
        <a href="/" className="guest-back"><ArrowLeft size={15} /> Back to website</a>

        {loading ? (
          <div className="guest-state">
            <div className="guest-loader" />
            <h2>Loading your conversation...</h2>
            <p>Please wait while we retrieve your safari enquiry.</p>
          </div>
        ) : error ? (
          <div className="guest-state">
            <MessageCircle size={35} />
            <h2>Conversation unavailable</h2>
            <p>{error}</p>
            <a href="/" className="button button-dark">Return to website</a>
          </div>
        ) : enquiry ? (
          <>
            <div className="guest-intro">
              <div className="section-kicker">SPLINDER SAFARIS SUPPORT</div>
              <h1>Your safari <em>conversation.</em></h1>
              <p>Hello {enquiry.name}, this is your private space to discuss your safari plans with our team.</p>
            </div>

            <section className="guest-enquiry-card">
              <div className="guest-card-heading">
                <div>
                  <span className="guest-label">YOUR ENQUIRY</span>
                  <h2>{enquiry.safari}</h2>
                </div>
                <span className="guest-status">{enquiry.status}</span>
              </div>
              <div className="guest-details">
                <div><span>Travel date</span><strong>{enquiry.travelDate ? new Date(enquiry.travelDate).toLocaleDateString() : 'To be discussed'}</strong></div>
                <div><span>Travellers</span><strong>{enquiry.travellers}</strong></div>
              </div>
              {enquiry.message && <p className="guest-original-message">{enquiry.message}</p>}
            </section>

            {enquiry.adminItinerary && ['sent', 'accepted'].includes(enquiry.itineraryStatus || '') && (
              <section className="guest-enquiry-card guest-itinerary">
                <div className="guest-card-heading">
                  <div>
                    <span className="guest-label">PREPARED FOR YOUR JOURNEY</span>
                    <h2>Your updated safari itinerary</h2>
                  </div>
                  <span className="guest-status">{enquiry.itineraryStatus}</span>
                </div>

                {enquiry.adminItinerary.days?.map((day, index) => (
                  <article className="guest-itinerary-day" key={`${day.day || index + 1}-${index}`}>
                    <span className="guest-label">DAY {day.day || index + 1}</span>
                    {day.destination && <h3>{day.destination}</h3>}
                    {day.activities && <p><strong>Activities:</strong> {day.activities}</p>}
                    {day.accommodation && <p><strong>Accommodation:</strong> {day.accommodation}</p>}
                    {day.notes && <p><strong>Arrangements:</strong> {day.notes}</p>}
                    {Number(day.estimatedCost) > 0 && (
                      <p><strong>Estimated day cost:</strong> {enquiry.adminItinerary?.currency || 'KES'} {Number(day.estimatedCost).toLocaleString()}</p>
                    )}
                  </article>
                ))}

                {Number(enquiry.adminItinerary.totalEstimate) > 0 && (
                  <div className="guest-itinerary-total">
                    <span>Estimated total trip cost</span>
                    <strong>{enquiry.adminItinerary.currency || 'KES'} {Number(enquiry.adminItinerary.totalEstimate).toLocaleString()}</strong>
                  </div>
                )}
                <p className="guest-itinerary-note">Please review your proposed itinerary and message our team below if you would like any changes.</p>
              </section>
            )}

            <section className="guest-conversation">
              <div className="guest-conversation-heading">
                <MessageCircle size={19} />
                <div><h2>Messages</h2><p>Continue planning your journey with our team.</p></div>
              </div>

              {enquiry.replies.length === 0 ? (
                <div className="guest-empty">
                  <p>Your conversation is ready.</p>
                  <span>Our team has not replied yet. You can send us a message below.</span>
                </div>
              ) : (
                <div className="guest-messages">
                  {enquiry.replies.map((reply, index) => (
                    <article
                      className={`guest-message ${reply.senderName === 'Safari Guest' ? 'guest-message-own' : ''}`}
                      key={`${reply.createdAt}-${index}`}
                    >
                      <div className="guest-message-meta">
                        <strong>{reply.senderName === 'Safari Guest' ? 'You' : reply.senderName}</strong>
                        <time>{new Date(reply.createdAt).toLocaleString()}</time>
                      </div>
                      <p>{reply.message}</p>
                    </article>
                  ))}
                </div>
              )}

              <form className="guest-reply-form" onSubmit={sendReply}>
                <label htmlFor="guest-reply">Your message</label>
                <textarea
                  id="guest-reply"
                  rows={4}
                  maxLength={2000}
                  value={message}
                  onChange={event => setMessage(event.target.value)}
                  placeholder="Ask a question or tell us more about your safari..."
                  required
                />
                {sendError && <p className="form-error" role="alert">{sendError}</p>}
                <div className="guest-reply-footer">
                  <span>{message.length}/2000 characters</span>
                  <button className="button button-dark" type="submit" disabled={sending || !message.trim()}>
                    {sending ? 'Sending...' : 'Send message'} <Send size={15} />
                  </button>
                </div>
              </form>
            </section>
          </>
        ) : null}
      </section>

      <footer className="guest-footer">
        Thoughtfully planned journeys. Wildly unforgettable Kenya.
      </footer>
    </main>
  )
}
