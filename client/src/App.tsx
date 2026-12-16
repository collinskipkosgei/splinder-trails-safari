import { useEffect, useState } from 'react'
import AdminApp from './admin/AdminApp'
import ClientApp from './client/ClientApp'
import ChatWidget from './chat/ChatWidget'
import CustomSafariPlanner from './CustomSafariPlanner'
import GuestEnquiryPage from './GuestEnquiryPage'
import {
  ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check,
  Compass, Globe2, Leaf, Menu, MessageCircle, ShieldCheck, Star, Users, X
} from 'lucide-react'

const packages = [
  {
    id: '',
    name: 'The Great Mara Escape',
    place: 'Maasai Mara National Reserve',
    days: '3 days / 2 nights',
    price: 'From KES 68,000',
    tag: 'BEST SELLER',
    image: 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=1200&q=85',
    description: 'Golden savannahs, abundant wildlife and unforgettable game drives.'
  },
  {
    id: '',
    name: 'Amboseli & Kilimanjaro',
    place: 'Amboseli National Park',
    days: '2 days / 1 night',
    price: 'From KES 45,000',
    tag: 'ICONIC VIEWS',
    image: 'https://images.unsplash.com/photo-1534177616072-ef7dc120449d?auto=format&fit=crop&w=1200&q=85',
    description: 'Meet Amboseli’s elephants beneath the magnificent mountain.'
  },
  {
    id: '',
    name: 'Rift Valley Discovery',
    place: 'Lake Nakuru National Park',
    days: '2 days / 1 night',
    price: 'From KES 39,000',
    tag: 'WILDLIFE & BIRDS',
    image: 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=1200&q=85',
    description: 'A scenic escape for rhino sightings, birdlife and dramatic landscapes.'
  }
]

const destinations = [
  { name: 'Maasai Mara', note: 'Big cats & open plains', image: 'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=900&q=85' },
  { name: 'Amboseli', note: 'Elephants & mountain views', image: 'https://images.unsplash.com/photo-1534177616072-ef7dc120449d?auto=format&fit=crop&w=900&q=85' },
  { name: 'Tsavo', note: 'Vast wilderness', image: 'https://images.unsplash.com/photo-1516934024742-b461fba47600?auto=format&fit=crop&w=900&q=85' },
  { name: 'Lake Nakuru', note: 'Rhinos & birdlife', image: 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=900&q=85' }
]

function App() {
  const guestMatch = window.location.pathname.match(/^\/enquiry\/([^/]+)\/?$/)
  if (guestMatch) return <GuestEnquiryPage token={decodeURIComponent(guestMatch[1])} />
  if (window.location.pathname.startsWith('/admin')) return <AdminApp />
  if (window.location.pathname.startsWith('/client')) return <ClientApp />
  const [menuOpen, setMenuOpen] = useState(false)
  const [livePackages, setLivePackages] = useState(packages)
  const [liveDestinations, setLiveDestinations] = useState(destinations)
  useEffect(() => {
    const api = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
    fetch(`${api}/packages`).then(r => r.ok ? r.json() : []).then((rows: any[]) => { if (rows.length) setLivePackages(rows.map((p, i) => ({ id: p._id, name: p.name, place: p.destination, days: p.duration, price: `From KES ${Number(p.priceFrom).toLocaleString()}`, tag: ['FEATURED', 'SAFARI ESCAPE', 'WILDLIFE'][i % 3], image: p.image || packages[i % packages.length].image, description: p.description || 'A memorable Kenya safari experience.' }))) }).catch(() => {})
    fetch(`${api}/destinations`).then(r => r.ok ? r.json() : []).then((rows: any[]) => { if (rows.length) setLiveDestinations(rows.map(d => ({ name: d.name, note: d.description, image: d.image || destinations[0].image }))) }).catch(() => {})
  }, [])
  const [bookingOpen, setBookingOpen] = useState(false)
  const [selectedTrip, setSelectedTrip] = useState('A tailor-made safari')

  const openBooking = (trip = 'A tailor-made safari') => {
    setSelectedTrip(trip)
    setBookingOpen(true)
    setMenuOpen(false)
  }


  return (
    <div className="site-shell">
      <div className="topbar">
        <span><span className="top-dot" /> Thoughtfully planned journeys across Kenya</span>
        <span className="topbar-right"><Globe2 size={14} /> Based in Kenya <span className="top-divider">|</span> English</span>
      </div>

      <header className="header">
        <a className="brand" href="#home" aria-label="Savanna Trails home">
          <span className="brand-mark"><Leaf size={22} strokeWidth={1.7} /></span>
          <span><strong>SAVANNA</strong><small>TRAILS & TOURS</small></span>
        </a>
        <button className="mobile-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
          <a href="#destinations" onClick={() => setMenuOpen(false)}>Destinations</a>
          <a href="#safaris" onClick={() => setMenuOpen(false)}>Safari packages</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>Our story</a>
          <a href="#journal" onClick={() => setMenuOpen(false)}>Travel journal</a>
          <button className="nav-cta" onClick={() => openBooking()}>Plan your safari <ArrowUpRight size={16} /></button>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-image" />
          <div className="hero-overlay" />
          <div className="hero-content">
            <div className="eyebrow light"><span /> THE WILD IS CALLING</div>
            <h1>Find your<br /><em>wild</em> in Kenya.</h1>
            <p>From sunrise game drives to quiet evenings under African skies, discover a safari that stays with you.</p>
            <div className="hero-actions">
              <a className="button button-light" href="#safaris">Explore safaris <ArrowRight size={17} /></a>
              <button className="text-button light-text" onClick={() => openBooking()}>Create a custom trip <ArrowUpRight size={16} /></button>
            </div>
          </div>
          <div className="hero-bottom">
            <span><Compass size={16} /> CURATED KENYA EXPERIENCES</span>
            <span>01 — 04 <ArrowDown size={15} /></span>
          </div>
          <div className="hero-side-note">KENYA · EAST AFRICA</div>
        </section>

        <section className="trust-strip">
          <div><ShieldCheck /><span><strong>Thoughtful planning</strong><small>Every detail considered</small></span></div>
          <div><Users /><span><strong>Personal experiences</strong><small>Made around your journey</small></span></div>
          <div><Leaf /><span><strong>Respect for nature</strong><small>Travel with care</small></span></div>
          <div><MessageCircle /><span><strong>Local support</strong><small>Here when you need us</small></span></div>
        </section>

        <section className="section intro-section" id="about">
          <div className="section-kicker">WELCOME TO THE WILD</div>
          <div className="intro-grid">
            <h2>Kenya is not just<br />a destination. It’s<br /><em>a feeling.</em></h2>
            <div className="intro-copy">
              <p className="lead">We bring you closer to the landscapes, wildlife and people that make this country extraordinary.</p>
              <p>Whether it’s your first safari or the next chapter in a lifelong love of travel, we help shape a journey that feels personal, seamless and full of discovery.</p>
              <a className="underlined-link" href="#safaris">Discover our approach <ArrowUpRight size={16} /></a>
            </div>
          </div>
        </section>

        <section className="section destinations-section" id="destinations">
          <div className="section-heading">
            <div><div className="section-kicker">EXPLORE KENYA</div><h2>Landscapes worth<br /><em>getting lost in.</em></h2></div>
            <p>Every region has its own rhythm. Find the setting that speaks to you.</p>
          </div>
          <div className="destination-grid">
            {liveDestinations.map((destination, index) => (
              <a className={`destination-card destination-${index + 1}`} href="#safaris" key={destination.name}>
                <img src={destination.image} alt={`${destination.name} safari landscape`} />
                <div className="destination-shade" />
                <div className="destination-info"><span>0{index + 1} / DESTINATION</span><h3>{destination.name}</h3><p>{destination.note}</p></div>
                <span className="circle-arrow"><ArrowUpRight size={19} /></span>
              </a>
            ))}
          </div>
        </section>

        <section className="featured-band">
          <div className="featured-image" />
          <div className="featured-content">
            <div className="section-kicker light-kicker">MORE THAN A GAME DRIVE</div>
            <h2>Go beyond<br />the expected.</h2>
            <p>Private journeys, local knowledge and the freedom to explore at your own pace. Your safari should feel like yours.</p>
            <button className="button button-outline-light" onClick={() => openBooking('A private, tailor-made safari')}>Design your journey <ArrowRight size={17} /></button>
          </div>
        </section>

        <section className="section packages-section" id="safaris">
          <div className="section-heading">
            <div><div className="section-kicker">CHOOSE YOUR ADVENTURE</div><h2>Journeys to <em>remember.</em></h2></div>
            <a className="underlined-link" href="#contact">View all experiences <ArrowUpRight size={16} /></a>
          </div>
          <div className="package-grid">
            {livePackages.map((trip) => (
              <article className="package-card" key={trip.name}>
                <div className="package-image"><img src={trip.image} alt={trip.place} /><span className="package-tag">{trip.tag}</span><button className="package-arrow" aria-label={`Enquire about ${trip.name}`} onClick={() => openBooking(trip.name)}><ArrowUpRight /></button></div>
                <div className="package-body">
                  <div className="package-meta"><span><CalendarDays size={14} /> {trip.days}</span><span><Star size={13} /> Safari experience</span></div>
                  <h3>{trip.name}</h3><p className="package-place">{trip.place}</p><p className="package-description">{trip.description}</p>
                  <div className="package-footer"><strong>{trip.price}</strong><div className="package-actions">{trip.id ? <button onClick={() => { window.location.href = `/client?package=${encodeURIComponent(trip.id)}` }}>Book now <ArrowRight size={15} /></button> : <button onClick={() => openBooking(trip.name)}>Enquire <ArrowRight size={15} /></button>}</div></div>
                </div>
              </article>
            ))}
          </div>
          <p className="price-note">Prices shown are illustrative starting prices and must be confirmed against travel dates, group size, park fees and accommodation availability.</p>
        </section>

        <section className="quote-section" id="journal">
          <div className="quote-mark">“</div>
          <blockquote>The best journeys are not measured in miles, but in the moments that make you feel alive.</blockquote>
          <span>THE SAVANNA TRAILS PHILOSOPHY</span>
        </section>

        <section className="section planning-section" id="contact">
          <div className="planning-copy">
            <div className="section-kicker">YOUR JOURNEY STARTS HERE</div>
            <h2>Let’s plan<br /><em>something wild.</em></h2>
            <p>Tell us what you have in mind. We’ll help you shape a Kenya safari around your dates, interests and travel style.</p>
            <div className="contact-detail"><MessageCircle size={18} /><span><strong>Prefer a conversation?</strong><small>Talk to our safari planning team.</small></span></div>
          </div>
          <div className="planning-card">
            <div className="planning-card-top"><span>START PLANNING</span><ArrowUpRight size={19} /></div>
            <h3>Your Kenya story<br />starts with a hello.</h3>
            <p>Share a few details and we'll take it from there.</p>
            <button className="button button-dark full-button" onClick={() => openBooking()}>Make an enquiry <ArrowRight size={17} /></button>
            <small className="response-note"><Check size={13} /> No obligation. Just the beginning of an adventure.</small>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-main">
          <a className="brand brand-footer" href="#home"><span className="brand-mark"><Leaf size={22} /></span><span><strong>SAVANNA</strong><small>TRAILS & TOURS</small></span></a>
          <p>Thoughtfully planned journeys.<br />Wildly unforgettable Kenya.</p>
          <div className="footer-links"><a href="#destinations">Destinations</a><a href="#safaris">Safari packages</a><a href="#about">About us</a><a href="#contact">Contact</a></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Savanna Trails. Brand name is a working placeholder.</span><span>Made for the love of Kenya.</span></div>
      </footer>

      {bookingOpen && (
        <CustomSafariPlanner
          initialSafari={selectedTrip}
          onClose={() => setBookingOpen(false)}
        />
      )}
      <ChatWidget />
    </div>
  )
}

export default App