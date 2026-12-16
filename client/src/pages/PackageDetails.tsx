import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, CalendarDays, MapPin, Leaf, Clock
} from 'lucide-react'

interface SafariPackage {
  _id: string
  name: string
  destination: string
  duration: string
  priceFrom: number
  description: string
  image: string
}

function PackageDetails() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [trip, setTrip] = useState<SafariPackage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const api = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
    const controller = new AbortController()

    setLoading(true)
    setError('')

    fetch(`${api}/packages/${id}`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.message || 'Could not load safari package.')
        }
        return data
      })
      .then(data => setTrip(data))
      .catch(error => {
        if (error.name !== 'AbortError') {
          setError(error.message || 'Something went wrong.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id])

  if (loading) {
    return <div className="package-state">Loading safari details...</div>
  }

  if (error || !trip) {
    return (
      <div className="package-state">
        <h2>Safari package not found</h2>
        <p>{error || 'This package may no longer be available.'}</p>
        <Link to="/" className="button button-dark">
          Return home
        </Link>
      </div>
    )
  }

  return (
    <div className="site-shell">
      <header className="header">
        <Link to="/" className="brand">
          <span className="brand-mark"><Leaf size={22} /></span>
          <span><strong>SAVANNA</strong><small>TRAILS & TOURS</small></span>
        </Link>
        <Link to="/#safaris" className="underlined-link">
          <ArrowLeft size={16} /> All safari packages
        </Link>
      </header>

      <main className="package-details">
        <div className="package-details-image">
          <img src={trip.image} alt={trip.name} />
          <span className="package-tag">SAFARI EXPERIENCE</span>
        </div>

        <div className="package-details-content">
          <div className="section-kicker">EXPLORE KENYA</div>
          <h1>{trip.name}</h1>
          <p className="package-place">
            <MapPin size={17} /> {trip.destination}
          </p>

          <div className="package-details-meta">
            <span><CalendarDays size={17} /> {trip.duration}</span>
            <span><Clock size={17} /> Carefully planned experience</span>
          </div>

          <h2>About this safari</h2>
          <p>{trip.description}</p>

          <div className="package-details-price">
            <span>Starting price</span>
            <strong>KES {trip.priceFrom.toLocaleString('en-KE')}</strong>
            <small>Per person. Final quotation depends on travel dates and arrangements.</small>
          </div>

          <button
            className="button button-dark"
            onClick={() => navigate(`/?enquire=${encodeURIComponent(trip.name)}`)}
          >
            Enquire about this safari <ArrowRight size={17} />
          </button>

          <p className="package-id">Package reference: {trip._id}</p>
        </div>
      </main>
    </div>
  )
}

export default PackageDetails
