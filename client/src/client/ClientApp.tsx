
import { useEffect, useState } from 'react'
import { CalendarDays, Compass, CreditCard, LayoutDashboard, LogOut, MessageCircle, UserRound, XCircle } from 'lucide-react'
import BookingForm from './BookingForm'
import ChatWidget from '../chat/ChatWidget'
import './client.css'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const TOKEN_KEY = 'savanna_customer_token'

type Customer = {
  id: string
  name: string
  email: string
  phone?: string
}

type PaymentRecord = {
  _id: string
  amount: number
  method: string
  transactionReference: string
  status: string
  verificationStatus: string
  receiptNumber?: string
  rejectionReason?: string
  createdAt: string
  paidAt?: string | null
}

type CustomerEnquiry = {
  _id: string
  safari: string
  travelDate?: string
  travellers: string
  message?: string
  status: string
  createdAt: string
  replies: { message: string; senderName?: string; createdAt: string }[]
}

type Booking = {
  _id: string
  packageName: string
  destination: string
  travelDate: string
  travellers: number
  pricePerPerson?: number
  subtotalAmount?: number
  discountRate?: number
  discountAmount?: number
  totalAmount: number
  depositRequired?: number
  amountPaid?: number
  balanceDue?: number
  paymentStatus?: string
  approvalStatus?: string
  approvalNotes?: string
  status: string
  payments?: PaymentRecord[]
}

function payableBalance(booking: Booking) {
  if (booking.approvalStatus === 'rejected' || booking.status === 'cancelled') {
    return 0
  }

  return booking.balanceDue ?? booking.totalAmount
}

export default function ClientApp() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '')
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [bookings, setBookings] = useState<Booking[]>([])
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([])
  const [selectedPackageId, setSelectedPackageId] = useState(
    () => new URLSearchParams(window.location.search).get('package') || ''
  )
  const [page, setPage] = useState(
    () => new URLSearchParams(window.location.search).get('package') ? 'booking' : 'overview'
  )
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('mpesa')
  const [paymentReference, setPaymentReference] = useState('')
  const [submittingPayment, setSubmittingPayment] = useState(false)
  const [paymentMessage, setPaymentMessage] = useState('')


  async function request(path: string, options: RequestInit = {}) {
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Request failed.')
    return data
  }

  useEffect(() => {
    if (!token) return

    let active = true

    async function loadDashboard() {
      try {
        const profile = await request('/auth/customer/me')
        const history = await request('/customer/bookings')
        const enquiryHistory = await request('/customer/enquiries')

        if (active) {
          setCustomer(profile.customer)
          setBookings(history.bookings)
          setEnquiries(enquiryHistory.enquiries || [])
        }
      } catch {
        if (active) {
          localStorage.removeItem(TOKEN_KEY)
          setToken('')
          setCustomer(null)
          setError('Your session has expired. Please sign in again.')
        }
      }
    }

    loadDashboard()
    return () => { active = false }
  }, [token])

  async function authenticate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const endpoint = mode === 'login'
        ? '/auth/customer/login'
        : '/auth/customer/register'

      const body = mode === 'login'
        ? { email, password }
        : { name, email, phone, password }

      const response = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Authentication failed.')

      localStorage.setItem(TOKEN_KEY, data.token)
      setToken(data.token)
      setCustomer(data.customer)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY)
    setToken('')
    setCustomer(null)
    setBookings([])
    setEnquiries([])
    setPassword('')
    setPage('overview')
  }

  async function cancelBooking(id: string) {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return

    try {
      await request(`/customer/bookings/${id}/cancel`, { method: 'PATCH' })
      const history = await request('/customer/bookings')
      setBookings(history.bookings)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed.')
    }
  }

  async function submitPayment(e: React.FormEvent<HTMLFormElement>, bookingId: string) {
    e.preventDefault()
    setError('')
    setPaymentMessage('')
    setSubmittingPayment(true)

    try {
      await request(`/customer/bookings/${bookingId}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(paymentAmount),
          method: paymentMethod,
          transactionReference: paymentReference
        })
      })

      const history = await request('/customer/bookings')
      setBookings(history.bookings)
      setPaymentAmount('')
      setPaymentReference('')
      setPaymentMessage('Payment submitted. It is awaiting administrator verification.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment submission failed.')
    } finally {
      setSubmittingPayment(false)
      }
  }

  function handleBookingCreated(booking: Booking) {
    setBookings(current => [
      booking,
      ...current.filter(item => item._id !== booking._id)
    ])
    setSelectedPackageId('')
    window.history.replaceState({}, '', window.location.pathname)
    setPage('bookings')
    setError('')
  }

  const money = (amount: number) =>
    `KES ${Number(amount).toLocaleString('en-KE')}`

  if (!token || !customer) {
    return (
      <>
      <div className="client-auth">
        <form className="client-auth-card" onSubmit={authenticate}>
          <a href="/" className="client-brand">SAVANNA <span>TRAILS</span></a>
          <p className="client-eyebrow">YOUR SAFARI EXPERIENCE</p>
          <h1>{mode === 'login' ? 'Welcome back.' : 'Create your account.'}</h1>
          <p>Access your safari bookings and manage your travel plans.</p>

          {mode === 'register' && <>
            <label>Full name
              <input required value={name} onChange={e => setName(e.target.value)} />
            </label>
            <label>Phone number
              <input value={phone} onChange={e => setPhone(e.target.value)} />
            </label>
          </>}

          <label>Email address
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          <label>Password
            <input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} />
          </label>

          {error && <p className="client-error">{error}</p>}
          <button className="client-primary" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>

          <p className="client-switch">
            {mode === 'login' ? "Don't have an account?" : 'Already registered?'}
            <button type="button" onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login')
              setError('')
            }}>
              {mode === 'login' ? 'Create account' : 'Sign in'}
            </button>
          </p>
          <a href="/">← Back to website</a>
        </form>
      </div>
      <ChatWidget />
      </>
    )
  }

  const nav = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'bookings', label: 'My bookings', icon: CalendarDays },
    { id: 'messages', label: 'Messages', icon: MessageCircle },
    { id: 'packages', label: 'Explore safaris', icon: Compass },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'profile', label: 'My profile', icon: UserRound }
  ]

  return (
    <div className="client-layout">
      <aside className="client-sidebar">
        <a href="/" className="client-brand">SAVANNA <span>TRAILS</span></a>
        <p className="client-eyebrow">CLIENT PORTAL</p>
        <nav>
          {nav.map(item => {
            const Icon = item.icon
            return (
              <button key={item.id}
                className={page === item.id ? 'active' : ''}
                onClick={() => {
                  if (item.id === 'packages') {
                    window.location.href = '/'
                  } else {
                    setPage(item.id)
                  }
                }}>
                <Icon size={18} /> {item.label}
              </button>
            )
          })}
        </nav>
        <button className="client-logout" onClick={logout}>
          <LogOut size={18} /> Sign out
        </button>
      </aside>

      <main className="client-main">

        {page === 'booking' && (
          selectedPackageId ? (
            <BookingForm
              token={token}
              packageId={selectedPackageId}
              onCreated={handleBookingCreated}
            />
          ) : (
            <section className="client-panel">
              <h3>No safari selected</h3>
              <p>Please return to the website and choose a safari package.</p>
              <a href="/">Explore safari packages</a>
            </section>
          )
        )}

        <header className="client-header">
          <div>
            <p className="client-eyebrow">SPLINDER SAFARIS / CLIENT AREA</p>
            <h2>{page === 'overview' ? 'My dashboard' : page === 'booking' ? 'Book your safari' : nav.find(n => n.id === page)?.label}</h2>
          </div>
          <div className="client-user">
            <span>{customer.name.charAt(0).toUpperCase()}</span>
            {customer.name}
          </div>
        </header>

        {error && <p className="client-error">{error}</p>}

        {page === 'overview' && <>
          <h1>Welcome, {customer.name.split(' ')[0]}!</h1>
          <p className="client-muted">Manage your safari adventures in one place.</p>
          <div className="client-stats">
            <article><CalendarDays /><span>Total bookings</span><strong>{bookings.length}</strong></article>
            <article><CreditCard /><span>Total booking value</span><strong>{money(bookings
              .filter(b => b.approvalStatus !== 'rejected' && b.status !== 'cancelled')
              .reduce((sum, b) => sum + b.totalAmount, 0))}</strong></article>
            <article><Compass /><span>Upcoming safaris</span><strong>{bookings.filter(b => b.status === 'confirmed' && new Date(b.travelDate) >= new Date()).length}</strong></article>
            <article><CreditCard /><span>Outstanding balance</span><strong>{money(bookings.reduce((sum, b) => sum + payableBalance(b), 0))}</strong></article>
          </div>
          <div className="client-quick-actions">
            <button type="button" onClick={() => setPage('bookings')}><CalendarDays size={18} /><span><strong>My bookings</strong><small>View quotations and approval decisions</small></span></button>
            <button type="button" onClick={() => setPage('payments')}><CreditCard size={18} /><span><strong>Payments and receipts</strong><small>Track verification and outstanding balances</small></span></button>
            <a href="/"><Compass size={18} /><span><strong>Explore safaris</strong><small>Discover your next destination</small></span></a>
          </div>
          <section className="client-panel">
            <h3>Recent bookings</h3>
            {bookings.length === 0
              ? <p>You have no bookings yet. Explore our safari packages to get started.</p>
              : bookings.slice(0, 5).map(b => (
                <div className="client-booking" key={b._id}>
                  <div><strong>{b.packageName}</strong><p>{b.destination}</p></div>
                  <span className={`client-status ${b.status}`}>{b.status}</span>
                </div>
              ))}
          </section>
        </>}

        {page === 'bookings' && <>
          <section className="client-panel">
            <h3>My safari bookings</h3>
            {bookings.length === 0 && <p>No bookings found.</p>}

            {bookings.map(b => (
              <article className="client-booking-details" key={b._id}>
                <div className="client-booking">
                  <div>
                    <strong>{b.packageName}</strong>
                    <p>{b.destination} · {new Date(b.travelDate).toLocaleDateString()}</p>
                    <p>{b.travellers} traveller(s)</p>
                  </div>
                  <div>
                    <span className={`client-status ${b.approvalStatus || b.status}`}>
                      {b.approvalStatus || b.status}
                    </span>
                    {b.status === 'pending' && b.approvalStatus === 'pending' &&
                      <button className="client-cancel" onClick={() => cancelBooking(b._id)}>
                        <XCircle size={15} /> Cancel
                      </button>}
                  </div>
                </div>

                <div className="client-quotation">
                  <h4>Itemised safari quotation</h4>
                  <div><span>Price per person</span><strong>{money(b.pricePerPerson || 0)}</strong></div>
                  <div><span>Travellers</span><strong>{b.travellers}</strong></div>
                  <div><span>Package subtotal</span><strong>{money(b.subtotalAmount || 0)}</strong></div>
                  <div><span>Group discount ({b.discountRate || 0}%)</span><strong>- {money(b.discountAmount || 0)}</strong></div>
                  <div className="quotation-total"><span>Total after discount</span><strong>{money(b.totalAmount)}</strong></div>
                  <div><span>Required deposit (30%)</span><strong>{money(b.depositRequired || 0)}</strong></div>
                  <div><span>Verified amount paid</span><strong>{money(b.amountPaid || 0)}</strong></div>
                  <div><span>Outstanding balance</span><strong>{money(payableBalance(b))}</strong></div>
                </div>

                <section className="client-panel">
                  <h4>Approval decision</h4>
                  <p>Booking approval: <strong>{b.approvalStatus || 'pending'}</strong></p>
                  <p>Payment status: <strong>{(b.paymentStatus || 'unpaid').replace(/_/g, ' ')}</strong></p>
                  {b.approvalNotes && <p>Administrator notes: {b.approvalNotes}</p>}
                  {b.approvalStatus === 'pending' &&
                    <p className="client-muted">Your booking is awaiting administrator review. Approval requires verification of at least the required deposit.</p>}
                </section>

                <section className="client-panel">
                  <h4>Payment history</h4>
                  {!b.payments?.length && <p>No payment submissions yet.</p>}
                  {b.payments?.map(payment => (
                    <div className="client-booking" key={payment._id}>
                      <div>
                        <strong>{money(payment.amount)} · {payment.method.toUpperCase()}</strong>
                        <p>Reference: {payment.transactionReference}</p>
                        <p>{new Date(payment.createdAt).toLocaleString()}</p>
                        {payment.rejectionReason && <p>Reason: {payment.rejectionReason}</p>}
                        {payment.verificationStatus === 'verified' && payment.receiptNumber &&
                          <p><strong>Receipt: {payment.receiptNumber}</strong></p>}
                      </div>
                      <span className={`client-status ${payment.verificationStatus}`}>
                        {payment.verificationStatus}
                      </span>
                    </div>
                  ))}
                </section>

                {b.approvalStatus !== 'rejected' && b.status !== 'cancelled' &&
                  payableBalance(b) > 0 && (
                  <form className="client-panel" onSubmit={e => submitPayment(e, b._id)}>
                    <h4>Submit a payment</h4>
                    <p className="client-muted">
                      Enter the details of a payment you have already made. It will remain pending until verified by our administrator.
                    </p>
                    <button
                      type="button"
                      className="client-primary"
                      disabled={submittingPayment}
                      onClick={() => setPaymentAmount(String(payableBalance(b)))}
                    >
                      Pay Full Outstanding Balance ({money(payableBalance(b))})
                    </button>
                    <label>Amount paid (KES)
                      <input
                        type="number"
                        min="1"
                        max={payableBalance(b)}
                        step="0.01"
                        required
                        value={paymentAmount}
                        onChange={e => setPaymentAmount(e.target.value)}
                        placeholder="Enter amount"
                      />
                    </label>
                    <label>Payment method
                      <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                        <option value="mpesa">M-Pesa</option>
                        <option value="bank">Bank transfer</option>
                        <option value="card">Card</option>
                        <option value="cash">Cash</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                    <label>Transaction reference
                      <input
                        required
                        minLength={4}
                        maxLength={50}
                        value={paymentReference}
                        onChange={e => setPaymentReference(e.target.value)}
                        placeholder="e.g. M-Pesa transaction code"
                      />
                    </label>
                    <button className="client-primary" disabled={submittingPayment}>
                      {submittingPayment ? 'Submitting...' : 'Submit payment for verification'}
                    </button>
                  </form>
                )}
              </article>
            ))}
            {paymentMessage && <p className="client-muted">{paymentMessage}</p>}
          </section>
        </>}

        {page === 'messages' && <>
          <section className="client-panel">
            <h3>Messages from Splinder Safaris</h3>
            <p className="client-muted">
              Read responses and updates about your safari enquiries here.
            </p>

            {enquiries.length === 0 && (
              <p>You do not have any safari enquiry messages yet.</p>
            )}

            {enquiries.map(enquiry => (
              <article className="client-booking-details" key={enquiry._id}>
                <div className="client-booking">
                  <div>
                    <strong>{enquiry.safari}</strong>
                    <p>Enquiry sent {new Date(enquiry.createdAt).toLocaleDateString()}</p>
                    <p>Travellers: {enquiry.travellers}</p>
                    <p>Enquiry status: <b>{enquiry.status}</b></p>
                  </div>
                </div>

                {enquiry.message && (
                  <div className="client-message-original">
                    <b>Your original message</b>
                    <p>{enquiry.message}</p>
                  </div>
                )}

                <div className="client-message-thread">
                  <h4>Conversation</h4>
                  {enquiry.replies?.length
                    ? enquiry.replies.map((reply, index) => (
                      <article className="client-message-reply" key={`${reply.createdAt}-${index}`}>
                        <b>{reply.senderName || 'Splinder Safaris Team'}</b>
                        <p>{reply.message}</p>
                        <small>{new Date(reply.createdAt).toLocaleString()}</small>
                      </article>
                    ))
                    : <p className="client-muted">The team has not replied to this enquiry yet.</p>}
                </div>
              </article>
            ))}
          </section>
        </>}

        {page === 'payments' && <section className="client-panel">
          <h3>My payments and receipts</h3>
          <p>Total booking value: <strong>{money(bookings
              .filter(b => b.approvalStatus !== 'rejected' && b.status !== 'cancelled')
              .reduce((sum, b) => sum + b.totalAmount, 0))}</strong></p>
          <p>Verified payments: <strong>{money(bookings.reduce((sum, b) => sum + (b.amountPaid || 0), 0))}</strong></p>
          <p>Outstanding balances: <strong>{money(bookings.reduce((sum, b) => sum + payableBalance(b), 0))}</strong></p>

          {bookings.flatMap(b => (b.payments || []).map(payment => ({ ...payment, packageName: b.packageName }))).length === 0
            ? <p>No payment records found.</p>
            : bookings.flatMap(b => (b.payments || []).map(payment => ({ ...payment, packageName: b.packageName }))).map(payment => (
              <div className="client-booking" key={payment._id}>
                <div>
                  <strong>{payment.packageName} · {money(payment.amount)}</strong>
                  <p>{payment.method.toUpperCase()} · {payment.transactionReference}</p>
                  <p>{new Date(payment.createdAt).toLocaleString()}</p>
                  {payment.verificationStatus === 'verified' && payment.receiptNumber &&
                    <p><strong>Receipt: {payment.receiptNumber}</strong></p>}
                  {payment.rejectionReason && <p>Reason: {payment.rejectionReason}</p>}
                </div>
                <span className={`client-status ${payment.verificationStatus}`}>
                  {payment.verificationStatus}
                </span>
              </div>
            ))}
          <p className="client-muted">Only administrator-verified payments count as received funds.</p>
        </section>}

        {page === 'profile' && <section className="client-panel">
          <h3>My profile</h3>
          <p><strong>Name:</strong> {customer.name}</p>
          <p><strong>Email:</strong> {customer.email}</p>
          <p><strong>Phone:</strong> {customer.phone || 'Not provided'}</p>
          <p className="client-muted">Profile editing can be connected after adding a secure profile update endpoint.</p>
        </section>}
      </main>
      <ChatWidget />
    </div>
  )
}
