import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, MapPin, ArrowRight } from 'lucide-react'

interface SafariPackage {
  _id: string
  name: string
  destination: string
  duration: string
  priceFrom: number
  description: string
  image: string
}

export default function PackageDetails() {
  const { id } = useParams()
  const [safari, setSafari] = useState<SafariPackage | null>(null)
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
        if (!response.ok) throw new Error(data.message || 'Package not found.')
        return data
      })
      .then(data => setSafari(data))
      .catch(error => {
        if (error.name !== 'AbortError') {
          setError(error.message || 'Could not load safari package.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id])

  if (loading) return <div className="package-details-state">Loading safari package...</div>

  if (error || !safari) {
    return (
      <div className="package-details-state">
        <h2>Safari package unavailable</h2>
        <p>{error || 'This package could not be found.'}</p>
        <Link to="/">Return to homepage</Link>
      </div>
    )
  }

  return (
    <div className="package-details-page">
      <header className="details-header">
        <Link to="/" className="details-back">
          <ArrowLeft size={17} /> Back to safaris
        </Link>
        <span>SPLINDER SAFARIS & TOURS</span>
      </header>

      <section className="details-hero">
        <img
          src={safari.image || 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=1600&q=85'}
          alt={safari.destination}
        />
        <div className="details-hero-overlay">
          <span>EXPLORE KENYA</span>
          <h1>{safari.name}</h1>
          <p><MapPin size={16} /> {safari.destination}</p>
        </div>
      </section>

      <main className="details-content">
        <div className="details-description">
          <span className="section-kicker">YOUR NEXT ADVENTURE</span>
          <h2>Discover the experience.</h2>
          <p>{safari.description || 'Discover an unforgettable safari experience in Kenya.'}</p>

          <div className="details-meta">
            <span><CalendarDays size={17} /> {safari.duration}</span>
            <span><MapPin size={17} /> {safari.destination}</span>
          </div>
        </div>

        <aside className="details-booking-card">
          <span>STARTING FROM</span>
          <h2>KES {Number(safari.priceFrom).toLocaleString()}</h2>
          <p>Price to be confirmed by our safari team.</p>
          <Link to="/" state={{ enquiryPackage: safari.name }} className="button button-dark full-button">
            Enquire about this safari <ArrowRight size={17} />
          </Link>
        </aside>
      </main>
    </div>
  )
}
