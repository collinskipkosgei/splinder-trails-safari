import { useEffect, useState } from 'react'
import { CalendarDays, Users, ArrowRight } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

type SafariPackage = {
  _id: string
  name: string
  destination: string
  duration: string
  priceFrom: number
  description: string
  image: string
}

type Props = {
  token: string
  packageId: string
  onCreated: (booking: any) => void
}

export default function BookingForm({ token, packageId, onCreated }: Props) {
  const [safari, setSafari] = useState<SafariPackage | null>(null)
  const [travelDate, setTravelDate] = useState('')
  const [travellers, setTravellers] = useState(1)
  const [specialRequests, setSpecialRequests] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const today = new Date()
  const minDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-')

  useEffect(() => {
    let active = true

    async function loadPackage() {
      try {
        const response = await fetch(`${API}/packages/${packageId}`)
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Could not load safari package.')
        }

        if (active) setSafari(data)
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not load package.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    if (!packageId) {
      setError('No safari package was selected.')
      setLoading(false)
    } else {
      loadPackage()
    }

    return () => { active = false }
  }, [packageId])

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const response = await fetch(`${API}/customer/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          safariPackage: packageId,
          travelDate,
          travellers,
          specialRequests
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Booking could not be created.')
      }

      onCreated(data.booking)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <section className="client-panel"><p>Loading safari details...</p></section>

  if (!safari) {
    return (
      <section className="client-panel">
        <h3>Unable to load safari</h3>
        <p className="client-error">{error}</p>
      </section>
    )
  }

  const money = (value: number) =>
    Math.round((value + Number.EPSILON) * 100) / 100

  const subtotal = money(safari.priceFrom * travellers)
  const discountRate = travellers >= 6 ? 10 : 0
  const discount = money(subtotal * discountRate / 100)
  const total = money(subtotal - discount)
  const deposit = money(total * 0.30)
  const balance = money(total - deposit)

  return (
    <section className="client-panel client-booking-form">
      <p className="client-eyebrow">RESERVE YOUR ADVENTURE</p>
      <h3>Book your safari</h3>

      {safari.image && (
        <img
          className="client-safari-image"
          src={safari.image}
          alt={safari.name}
        />
      )}

      <h2>{safari.name}</h2>
      <p>{safari.destination} · {safari.duration}</p>
      <p>From <strong>KES {safari.priceFrom.toLocaleString('en-KE')}</strong> per traveller</p>

      <form onSubmit={submitBooking}>
        <label>
          <CalendarDays size={16} /> Preferred travel date
          <input
            type="date"
            min={minDate}
            required
            value={travelDate}
            onChange={e => setTravelDate(e.target.value)}
          />
        </label>

        <label>
          <Users size={16} /> Number of travellers
          <input
            type="number"
            min="1"
            max="50"
            required
            value={travellers}
            onChange={e => setTravellers(Number(e.target.value))}
          />
        </label>

        <label>
          Special requests
          <textarea
            rows={4}
            maxLength={2000}
            value={specialRequests}
            onChange={e => setSpecialRequests(e.target.value)}
            placeholder="Accommodation preferences, dietary needs or other requests..."
          />
        </label>

        <div className="client-quotation">
          <h4>Estimated safari quotation</h4>
          <div><span>Package subtotal</span><strong>KES {subtotal.toLocaleString('en-KE')}</strong></div>
          <div><span>Group discount ({discountRate}%)</span><strong>- KES {discount.toLocaleString('en-KE')}</strong></div>
          <div className="quotation-total"><span>Total after discount</span><strong>KES {total.toLocaleString('en-KE')}</strong></div>
          <div><span>Required deposit (30%)</span><strong>KES {deposit.toLocaleString('en-KE')}</strong></div>
          <div><span>Remaining balance</span><strong>KES {balance.toLocaleString('en-KE')}</strong></div>
        </div>

        {error && <p className="client-error">{error}</p>}

        <button className="client-primary" disabled={submitting}>
          {submitting ? 'Creating booking...' : 'Confirm booking request'}
          <ArrowRight size={17} />
        </button>
      </form>

      <p className="client-muted">
        Your booking will be submitted for confirmation. This step does not
        process a payment.
      </p>
    </section>
  )
}
