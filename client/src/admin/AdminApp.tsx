import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, CalendarDays, CreditCard, LogOut, Mail, MapPin, Package, RefreshCw, ShieldCheck, Users, Plus, X } from 'lucide-react'
import './admin.css'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
type Tab = 'overview' | 'enquiries' | 'bookings' | 'payments' | 'customers' | 'packages' | 'destinations'
type Enquiry = { _id: string; name: string; email: string; phone?: string; safari: string; travelDate?: string; travellers: string; message?: string; safariPlan?: Record<string, unknown> | null; adminItinerary?: Record<string, unknown> | null; itineraryStatus?: string; status: string; createdAt: string; adminNotes?: string; replies?: { message: string; senderName?: string; createdAt: string }[] }
type ItineraryDay = {
  day: number
  destination: string
  activities: string
  accommodation: string
  notes: string
  estimatedCost: string
}
type ItineraryDraft = {
  currency: string
  totalEstimate: string
  days: ItineraryDay[]
}
type Item = { _id: string; name: string; destination?: string; duration?: string; priceFrom?: number; description?: string; image?: string; active: boolean }
type Stats = {
  totalEnquiries: number
  newEnquiries: number
  confirmedBookings: number
  activePackages: number
  totalBookings?: number
  pendingBookings?: number
  pendingPayments?: number
  totalRevenue?: number
}
type CustomerInfo = { _id: string; name: string; email: string; phone?: string }
type AdminCustomer = CustomerInfo & { createdAt: string; totalBookings: number; totalSpent: number }
type BookingPayment = { _id: string; amount: number; method: string; transactionReference: string; verificationStatus: string; receiptNumber?: string; rejectionReason?: string; createdAt: string }
type AdminBooking = {
  _id: string
  customer?: CustomerInfo
  packageName: string
  destination: string
  travelDate: string
  travellers: number
  pricePerPerson?: number
  subtotalAmount?: number
  discountRate?: number
  discountAmount?: number
  totalAmount: number
  depositRequired: number
  amountPaid: number
  balanceDue: number
  paymentStatus: string
  approvalStatus: string
  approvalNotes?: string
  payments?: BookingPayment[]
}
type AdminPayment = BookingPayment & {
  customer?: CustomerInfo
  booking?: { _id: string; packageName?: string; destination?: string; travelDate?: string; travellers?: number; totalAmount?: number; depositRequired?: number; amountPaid?: number; balanceDue?: number }
}

async function request(path: string, token: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) } })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Request failed')
  return data
}

export default function AdminApp() {
  const [token, setToken] = useState(() => localStorage.getItem('savanna_admin_token') || '')
  const [adminName, setAdminName] = useState('Administrator')
  const [tab, setTab] = useState<Tab>('overview')
  const [stats, setStats] = useState<Stats>({ totalEnquiries: 0, newEnquiries: 0, confirmedBookings: 0, activePackages: 0 })
  const [enquiries, setEnquiries] = useState<Enquiry[]>([])
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null)
  const [enquiryNote, setEnquiryNote] = useState('')
  const [noteSaveMessage, setNoteSaveMessage] = useState('')
  const [replyDraft, setReplyDraft] = useState('')
  const [replySendMessage, setReplySendMessage] = useState('')
  const [itineraryDraft, setItineraryDraft] = useState<ItineraryDraft>({ currency: 'KES', totalEstimate: '', days: [] })
  const [itineraryMessage, setItineraryMessage] = useState('')
  const [bookings, setBookings] = useState<AdminBooking[]>([])
  const [payments, setPayments] = useState<AdminPayment[]>([])
  const [customers, setCustomers] = useState<AdminCustomer[]>([])
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({})
  const [paymentReasons, setPaymentReasons] = useState<Record<string, string>>({})
  const [actionBusy, setActionBusy] = useState('')
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [editing, setEditing] = useState<Item | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [form, setForm] = useState({ name: '', destination: '', duration: '', priceFrom: '0', description: '', image: '', active: true })

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true); setError('')
    try {
      const [s, e, p, d, b, pay, c] = await Promise.all([
        request('/admin/stats', token),
        request('/admin/enquiries', token),
        request('/admin/packages', token),
        request('/admin/destinations', token),
        request('/admin/bookings', token),
        request('/admin/payments', token),
        request('/admin/customers', token)
      ])
      setStats(s)
      setEnquiries(e)
      setItems(tab === 'destinations' ? d : p)
      setBookings(b.bookings || [])
      setPayments(pay.payments || [])
      setCustomers(c.customers || [])
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load dashboard') }
    finally { setLoading(false) }
  }, [token, tab])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!token) return
    request('/auth/me', token).then(data => setAdminName(data.admin.name)).catch(() => { localStorage.removeItem('savanna_admin_token'); setToken('') })
  }, [token])

  const login = async (event: FormEvent) => {
    event.preventDefault(); setLoginBusy(true); setError('')
    try {
      const response = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Login failed')
      localStorage.setItem('savanna_admin_token', data.token); setToken(data.token); setAdminName(data.admin.name)
    } catch (err) { setError(err instanceof Error ? err.message : 'Login failed') }
    finally { setLoginBusy(false) }
  }
  const logout = () => { localStorage.removeItem('savanna_admin_token'); setToken(''); setPassword('') }
  const updateStatus = async (id: string, status: string) => {
    try {
      await request(`/admin/enquiries/${id}`, token, { method: 'PATCH', body: JSON.stringify({ status }) })
      await load()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update enquiry') }
  }

  const openEnquiry = (enquiry: Enquiry) => {
    setSelectedEnquiry(enquiry)
    setEnquiryNote(enquiry.adminNotes || '')
    setNoteSaveMessage('')
    setReplyDraft('')
    setReplySendMessage('')
    setItineraryMessage('')
    const source = (enquiry.adminItinerary || enquiry.safariPlan || {}) as Record<string, unknown>
    const rawDays = Array.isArray(source.days)
      ? source.days
      : Array.isArray(source.dailyItinerary) ? source.dailyItinerary : []
    const days = rawDays.map((value, index) => {
      const item = value && typeof value === 'object' ? value as Record<string, unknown> : {}
      return {
        day: Number(item.day) || index + 1,
        destination: String(item.destination || item.location || '' ),
        activities: String(item.activities || item.activity || '' ),
        accommodation: String(item.accommodation || '' ),
        notes: String(item.notes || '' ),
        estimatedCost: String(item.estimatedCost ?? item.cost ?? '' )
      }
    })
    setItineraryDraft({
      currency: String(source.currency || 'KES'),
      totalEstimate: String(source.totalEstimate ?? '' ),
      days
    })
    setError('')
  }

  const sendEnquiryReply = async () => {
    if (!selectedEnquiry || !replyDraft.trim()) return
    setActionBusy('enquiry-reply')
    setReplySendMessage('')
    setError('')
    try {
      const updated = await request(`/admin/enquiries/${selectedEnquiry._id}/replies`, token, {
        method: 'POST',
        body: JSON.stringify({ message: replyDraft.trim() })
      })
      setEnquiries(prev => prev.map(item => item._id === updated._id ? updated : item))
      setSelectedEnquiry(updated)
      setReplyDraft('')
      setReplySendMessage('Reply sent successfully.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not send reply'
      setReplySendMessage(`Send failed: ${message}`)
    } finally {
      setActionBusy('')
    }
  }

  const saveEnquiryNotes = async () => {
    if (!selectedEnquiry) return
    setActionBusy('enquiry-notes')
    setNoteSaveMessage('')
    setError('')
    try {
      const updated = await request(`/admin/enquiries/${selectedEnquiry._id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ adminNotes: enquiryNote })
      })
      setEnquiries(prev => prev.map(item => item._id === updated._id ? updated : item))
      setSelectedEnquiry(updated)
      setEnquiryNote(updated.adminNotes || '')
      setNoteSaveMessage('Notes saved successfully.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save enquiry notes'
      setNoteSaveMessage(`Save failed: ${message}`)
      setError(message)
    } finally {
      setActionBusy('')
    }
  }
  const updateItineraryDay = (index: number, key: keyof ItineraryDay, value: string) => {
    setItineraryDraft(current => ({
      ...current,
      days: current.days.map((day, i) => i === index ? { ...day, [key]: value } : day)
    }))
  }

  const saveItinerary = async (sendToCustomer: boolean) => {
    if (!selectedEnquiry) return
    if (!itineraryDraft.days.length) {
      setItineraryMessage("Add at least one itinerary day before saving.")
      return
    }
    setActionBusy("itinerary")
    setItineraryMessage("")
    try {
      const itinerary = {
        ...itineraryDraft,
        totalEstimate: Number(itineraryDraft.totalEstimate) || 0,
        days: itineraryDraft.days.map(day => ({
          ...day,
          estimatedCost: Number(day.estimatedCost) || 0
        }))
      }
      const updated = await request(`/admin/enquiries/${selectedEnquiry._id}/itinerary`, token, {
        method: "PATCH",
        body: JSON.stringify({
          itinerary,
          status: sendToCustomer ? "sent" : "draft",
          notifyCustomer: sendToCustomer
        })
      })
      setEnquiries(prev => prev.map(item => item._id === updated._id ? updated : item))
      setSelectedEnquiry(updated)
      setItineraryMessage(sendToCustomer ? "Itinerary sent to the customer." : "Itinerary draft saved.")
    } catch (err) {
      setItineraryMessage(`Save failed: ${err instanceof Error ? err.message : "Could not save itinerary"}`)
    } finally {
      setActionBusy("")
    }
  }

  const openNew = () => { setEditing(null); setEditorOpen(true); setForm({ name: '', destination: '', duration: '', priceFrom: '0', description: '', image: '', active: true }) }
  const openEdit = (item: Item) => { setEditing(item); setEditorOpen(true); setForm({ name: item.name, destination: item.destination || '', duration: item.duration || '', priceFrom: String(item.priceFrom || 0), description: item.description || '', image: item.image || '', active: item.active }) }
  const saveItem = async (event: FormEvent) => {
    event.preventDefault()
    const isDestination = tab === 'destinations'
    const body = isDestination ? { name: form.name, description: form.description, image: form.image, active: form.active } : { ...form, priceFrom: Number(form.priceFrom) }
    try {
      await request(isDestination ? `/admin/destinations${editing ? `/${editing._id}` : ''}` : `/admin/packages${editing ? `/${editing._id}` : ''}`, token, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) })
      setEditing(null); setEditorOpen(false); await load()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save record') }
  }
  const deleteItem = async (id: string) => {
    if (!window.confirm('Delete this record? This cannot be undone.')) return
    try { await request(`/admin/${tab}/${id}`, token, { method: 'DELETE' }); await load() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not delete record') }
  }

  const reviewBooking = async (id: string, decision: 'approve' | 'reject') => {
    const notes = adminNotes[id] || ''
    if (decision === 'reject' && !notes.trim()) {
      setError('Enter a reason before rejecting this booking.')
      return
    }
    setActionBusy(`${decision}-booking-${id}`)
    setError('')
    try {
      await request(`/admin/bookings/${id}/${decision}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ adminNotes: notes })
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not ${decision} booking`)
    } finally {
      setActionBusy('')
    }
  }

  const reviewPayment = async (id: string, decision: 'verify' | 'reject') => {
    const reason = paymentReasons[id] || ''
    if (decision === 'reject' && !reason.trim()) {
      setError('Enter a reason before rejecting this payment.')
      return
    }
    setActionBusy(`${decision}-payment-${id}`)
    setError('')
    try {
      await request(`/admin/payments/${id}/${decision}`, token, {
        method: 'PATCH',
        body: JSON.stringify(decision === 'reject' ? { reason } : {})
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not ${decision} payment`)
    } finally {
      setActionBusy('')
    }
  }

  const money = (value?: number) =>
    `KES ${Number(value || 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`


  if (!token) return <div className="admin-login-wrap"><form className="admin-login" onSubmit={login}><div className="admin-brand admin-login-brand"><img src="/splinder-safaris-logo.png" alt="Splinder Safaris" /></div><p className="admin-eyebrow">SECURE ADMIN AREA</p><h1>Welcome back.</h1><p className="admin-muted">Sign in to manage safari enquiries and experiences.</p>{error && <div className="admin-error">{error}</div>}<label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@yourcompany.com" /></label><label>Password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" /></label><button className="admin-primary" disabled={loginBusy}>{loginBusy ? 'Signing in…' : 'Sign in to dashboard'}</button><a href="/" className="admin-back">← Back to website</a></form></div>

  const nav: { id: Tab; label: string; icon: typeof Activity }[] = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'enquiries', label: 'Enquiries', icon: Mail },
    { id: 'bookings', label: 'Bookings', icon: CalendarDays },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'packages', label: 'Safari packages', icon: Package },
    { id: 'destinations', label: 'Destinations', icon: MapPin }
  ]
  return <div className="admin-layout"><aside className="admin-sidebar"><div className="admin-brand admin-sidebar-brand"><img src="/splinder-safaris-icon.png" alt="" /><div><b>Splinder</b><small>SAFARIS</small></div></div><p className="admin-side-label">WORKSPACE</p>{nav.map(n => <button key={n.id} className={tab === n.id ? 'admin-nav active' : 'admin-nav'} onClick={() => { setTab(n.id); setEditing(null); setEditorOpen(false) }}><n.icon size={18} />{n.label}{n.id === 'enquiries' && stats.newEnquiries > 0 && <i>{stats.newEnquiries}</i>}</button>)}<div className="admin-side-bottom"><ShieldCheck size={17} /><span>Protected admin access</span></div></aside>
    <main className="admin-main"><header className="admin-top"><div><span className="admin-eyebrow">SPLINDER SAFARIS / MANAGEMENT</span><h1>{tab === 'overview' ? 'Overview' : tab === 'enquiries' ? 'Safari enquiries' : tab === 'bookings' ? 'Bookings' : tab === 'payments' ? 'Payments' : tab === 'customers' ? 'Customers' : tab === 'packages' ? 'Safari packages' : 'Destinations'}</h1></div><div className="admin-user"><span className="admin-avatar">{adminName.charAt(0).toUpperCase()}</span><span>{adminName}</span><button onClick={logout} title="Sign out"><LogOut size={17} /></button></div></header>
    {error && <div className="admin-error inline-error">{error}<button onClick={() => setError('')}><X size={15}/></button></div>}
    {loading && <p className="admin-muted">Refreshing dashboard…</p>}
    {tab === 'overview' && <><div className="admin-stat-grid">{[
        { label: 'Total enquiries', value: stats.totalEnquiries, icon: Mail },
        { label: 'New enquiries', value: stats.newEnquiries, icon: Users },
        { label: 'Confirmed bookings', value: stats.confirmedBookings, icon: ShieldCheck },
        { label: 'Active packages', value: stats.activePackages, icon: Package },
        { label: 'Total bookings', value: stats.totalBookings ?? bookings.length, icon: CalendarDays },
        { label: 'Pending bookings', value: stats.pendingBookings ?? bookings.filter(b => b.approvalStatus === 'pending').length, icon: CalendarDays },
        { label: 'Pending payments', value: stats.pendingPayments ?? payments.filter(p => p.verificationStatus === 'pending').length, icon: CreditCard },
        { label: 'Verified revenue', value: money(stats.totalRevenue ?? payments.filter(p => p.verificationStatus === 'verified').reduce((sum, p) => sum + p.amount, 0)), icon: CreditCard }
      ].map(s => <div className="admin-stat" key={s.label}><span><s.icon size={19}/></span><small>{s.label}</small><strong>{s.value}</strong></div>)}</div><section className="admin-panel"><div className="admin-panel-head"><div><h2>Latest enquiries</h2><p>Recent requests from potential travellers</p></div><button className="admin-light-btn" onClick={() => setTab('enquiries')}>View all</button></div><EnquiryTable enquiries={enquiries.slice(0, 6)} onStatus={updateStatus} onOpen={openEnquiry}/></section></>}
    {tab === 'enquiries' && <section className="admin-panel"><div className="admin-panel-head"><div><h2>All enquiries</h2><p>Review requests and update their progress.</p></div><button className="admin-light-btn" onClick={load}><RefreshCw size={15}/> Refresh</button></div><EnquiryTable enquiries={enquiries} onStatus={updateStatus} onOpen={openEnquiry}/></section>}
    {tab === 'bookings' && <section className="admin-panel">
      <div className="admin-panel-head">
        <div><h2>Customer bookings</h2><p>Review quotations, deposits and booking approval requests.</p></div>
        <button className="admin-light-btn" onClick={load}><RefreshCw size={15}/> Refresh</button>
      </div>
      {bookings.length === 0 && <p className="admin-empty">No customer bookings have been submitted yet.</p>}
      <div className="admin-item-grid">
        {bookings.map(b => <article className="admin-item" key={b._id}>
          <div>
            <b>{b.packageName}</b>
            <p>{b.destination} · {b.travellers} traveller(s)</p>
            <small>{b.customer?.name || 'Customer'} · {b.customer?.email || 'No email'}{b.customer?.phone ? ' · ' + b.customer.phone : ''}</small>
            <p>Travel date: {new Date(b.travelDate).toLocaleDateString()}</p>
            <hr/>
            <b>Itemised quotation</b>
            <p>Price per person: {money(b.pricePerPerson)}</p>
            <p>Subtotal: {money(b.subtotalAmount)}</p>
            <p>Group discount ({b.discountRate || 0}%): -{money(b.discountAmount)}</p>
            <p><b>Total: {money(b.totalAmount)}</b></p>
            <p>30% deposit required: {money(b.depositRequired)}</p>
            <p>Verified amount paid: {money(b.amountPaid)}</p>
            <p>Balance due: {money(b.balanceDue)}</p>
            <p>Payment status: <b>{b.paymentStatus}</b></p>
            <p>Approval status: <b>{b.approvalStatus}</b></p>
            {b.approvalNotes && <p>Admin decision notes: {b.approvalNotes}</p>}
            <hr/>
            <b>Payment submissions</b>
            {!b.payments?.length && <p>No payment submissions yet.</p>}
            {b.payments?.map(payment => <p key={payment._id}>
              {money(payment.amount)} · {payment.method.toUpperCase()} · Ref: {payment.transactionReference || 'Not provided'} · {payment.verificationStatus}
              {payment.receiptNumber ? ' · Receipt: ' + payment.receiptNumber : ''}
              {payment.rejectionReason ? ' · Reason: ' + payment.rejectionReason : ''}
            </p>)}
            {b.approvalStatus === 'pending' && <>
              <label>Admin notes / rejection reason
                <textarea rows={2} value={adminNotes[b._id] || ''} onChange={e => setAdminNotes(prev => ({ ...prev, [b._id]: e.target.value }))} placeholder="Add an approval note or reason for rejection"/>
              </label>
              <div className="admin-item-actions">
                <button className="admin-primary" disabled={actionBusy !== '' || b.amountPaid < b.depositRequired} onClick={() => reviewBooking(b._id, 'approve')}>Approve booking</button>
                <button className="danger-text" disabled={actionBusy !== ''} onClick={() => reviewBooking(b._id, 'reject')}>Reject booking</button>
              </div>
              {b.amountPaid < b.depositRequired && <small>Approval is locked until the full 30% deposit has been verified.</small>}
            </>}
          </div>
        </article>)}
      </div>
    </section>}
    {tab === 'payments' && <section className="admin-panel">
      <div className="admin-panel-head">
        <div><h2>Payment verification</h2><p>Verify customer payment references before approving bookings.</p></div>
        <button className="admin-light-btn" onClick={load}><RefreshCw size={15}/> Refresh</button>
      </div>
      {payments.length === 0 && <p className="admin-empty">No customer payments have been submitted yet.</p>}
      <div className="admin-item-grid">
        {payments.map(payment => <article className="admin-item" key={payment._id}>
          <div>
            <b>{payment.customer?.name || 'Customer'}</b>
            <p>{payment.customer?.email || 'No email'}{payment.customer?.phone ? ' · ' + payment.customer.phone : ''}</p>
            <hr/>
            <b>{payment.booking?.packageName || 'Safari booking'}</b>
            <p>{payment.booking?.destination || ''}</p>
            <p>Payment amount: <b>{money(payment.amount)}</b></p>
            <p>Method: {payment.method.toUpperCase()}</p>
            <p>Transaction reference: <b>{payment.transactionReference || 'Not provided'}</b></p>
            <p>Submitted: {new Date(payment.createdAt).toLocaleString()}</p>
            <p>Verification status: <b>{payment.verificationStatus}</b></p>
            {payment.receiptNumber && <p>Receipt number: <b>{payment.receiptNumber}</b></p>}
            {payment.rejectionReason && <p>Rejection reason: {payment.rejectionReason}</p>}
            {payment.verificationStatus === 'pending' && <>
              <label>Reason if rejecting
                <textarea rows={2} value={paymentReasons[payment._id] || ''} onChange={e => setPaymentReasons(prev => ({ ...prev, [payment._id]: e.target.value }))} placeholder="Explain why this payment cannot be verified"/>
              </label>
              <div className="admin-item-actions">
                <button className="admin-primary" disabled={actionBusy !== ''} onClick={() => reviewPayment(payment._id, 'verify')}>Verify payment</button>
                <button className="danger-text" disabled={actionBusy !== ''} onClick={() => reviewPayment(payment._id, 'reject')}>Reject payment</button>
              </div>
            </>}
          </div>
        </article>)}
      </div>
    </section>}
    {tab === 'customers' && <section className="admin-panel">
      <div className="admin-panel-head">
        <div><h2>Registered customers</h2><p>Customer contact details and booking activity.</p></div>
        <button className="admin-light-btn" onClick={load}><RefreshCw size={15}/> Refresh</button>
      </div>
      <p className="admin-muted">{customers.length} registered customer(s)</p>
      {customers.length === 0 && <p className="admin-empty">No registered customers yet.</p>}
      <div className="admin-item-grid">
        {customers.map(customer => <article className="admin-item" key={customer._id}>
          <div className="admin-customer-heading">
            <span className="admin-customer-avatar">{customer.name.charAt(0).toUpperCase()}</span>
            <div><b>{customer.name}</b><small>Registered {new Date(customer.createdAt).toLocaleDateString()}</small></div>
          </div>
          <p>Email: {customer.email}</p>
          <p>Phone: {customer.phone || 'Not provided'}</p>
          <hr/>
          <p>Total bookings: <b>{customer.totalBookings}</b></p>
          <p>Verified amount paid: <b>{money(customer.totalSpent)}</b></p>
        </article>)}
      </div>
    </section>}
    {(tab === 'packages' || tab === 'destinations') && <section className="admin-panel"><div className="admin-panel-head"><div><h2>{tab === 'packages' ? 'Manage safari packages' : 'Manage destinations'}</h2><p>Add, update or remove website content.</p></div><button className="admin-primary small-primary" onClick={openNew}><Plus size={16}/> Add {tab === 'packages' ? 'package' : 'destination'}</button></div><div className="admin-item-grid">{items.map(item => <article className="admin-item" key={item._id}>{item.image && <img src={item.image} alt=""/>}<div><b>{item.name}</b><p>{item.destination || item.description || ''}</p>{tab === 'packages' && <strong>KES {Number(item.priceFrom || 0).toLocaleString()}</strong>}<small>{item.active ? 'Active' : 'Hidden'}</small></div><div className="admin-item-actions"><button onClick={() => openEdit(item)}>Edit</button><button className="danger-text" onClick={() => deleteItem(item._id)}>Delete</button></div></article>)}</div>{items.length === 0 && <p className="admin-empty">No records yet. Add your first {tab === 'packages' ? 'safari package' : 'destination'}.</p>}</section>}
    {editorOpen && (tab === 'packages' || tab === 'destinations') && <div className="admin-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) setEditorOpen(false) }}><form className="admin-edit-modal" onSubmit={saveItem}><button type="button" className="admin-modal-x" onClick={() => setEditorOpen(false)}><X/></button><h2>{editing ? 'Edit' : 'Add'} {tab === 'packages' ? 'safari package' : 'destination'}</h2><label>Name<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>{tab === 'packages' && <><label>Destination<input required value={form.destination} onChange={e => setForm({ ...form, destination: e.target.value })}/></label><div className="admin-form-row"><label>Duration<input required value={form.duration} onChange={e => setForm({ ...form, duration: e.target.value })} placeholder="3 days / 2 nights"/></label><label>Starting price (KES)<input type="number" min="0" required value={form.priceFrom} onChange={e => setForm({ ...form, priceFrom: e.target.value })}/></label></div></>}<label>Description<textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label><label>Image URL<input value={form.image} onChange={e => setForm({ ...form, image: e.target.value })}/></label><label className="admin-check"><input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })}/> Visible on website</label><button className="admin-primary">Save changes</button></form></div>}
    {selectedEnquiry && (
      <div className="admin-modal-bg" onMouseDown={event => {
        if (event.target === event.currentTarget) setSelectedEnquiry(null)
      }}>
        <section className="admin-enquiry-modal">
          <button className="admin-modal-x" onClick={() => setSelectedEnquiry(null)}><X/></button>
          <span className="admin-eyebrow">SAFARI ENQUIRY</span>
          <h2>{selectedEnquiry.name}</h2>
          <p className="admin-muted">Received {new Date(selectedEnquiry.createdAt).toLocaleString()}</p>

          <div className="admin-enquiry-contact">
            <div><small>Email</small><b>{selectedEnquiry.email}</b></div>
            <div><small>Phone / WhatsApp</small><b>{selectedEnquiry.phone || 'Not provided'}</b></div>
            <div><small>Safari interest</small><b>{selectedEnquiry.safari}</b></div>
            <div><small>Travel date</small><b>{selectedEnquiry.travelDate ? new Date(selectedEnquiry.travelDate).toLocaleDateString() : 'Flexible'}</b></div>
            <div><small>Travellers</small><b>{selectedEnquiry.travellers}</b></div>
            <div><small>Enquiry status</small><b>{selectedEnquiry.status}</b></div>
          </div>

          <h3>Complete safari requirements</h3>
          {selectedEnquiry.safariPlan
            ? <PlanValue value={selectedEnquiry.safariPlan}/>
            : <p className="admin-muted">This enquiry does not contain a detailed safari plan.</p>}

          <section className="admin-itinerary-editor">
            <h3>Admin itinerary builder</h3>
            <p className="admin-muted">Prepare a day-by-day safari proposal, add accommodation and activities, and estimate the cost.</p>
            <p><b>Itinerary status:</b> {selectedEnquiry.itineraryStatus || 'not_started'}</p>

            <div className="admin-form-row">
              <label>Currency
                <select value={itineraryDraft.currency} onChange={e => setItineraryDraft(prev => ({ ...prev, currency: e.target.value }))}>
                  <option value="KES">KES</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
              </label>
              <label>Total estimated trip cost
                <input type="number" min="0" value={itineraryDraft.totalEstimate} onChange={e => setItineraryDraft(prev => ({ ...prev, totalEstimate: e.target.value }))}/>
              </label>
            </div>

            {itineraryDraft.days.map((day, index) => (
              <article className="admin-item" key={day.day}>
                <h4>Day {day.day}</h4>
                <label>Destination / location
                  <input value={day.destination} onChange={e => updateItineraryDay(index, 'destination', e.target.value)} placeholder="e.g. Maasai Mara"/>
                </label>
                <label>Activities
                  <textarea rows={2} value={day.activities} onChange={e => updateItineraryDay(index, 'activities', e.target.value)} placeholder="Game drives, nature walks..."/>
                </label>
                <label>Accommodation
                  <input value={day.accommodation} onChange={e => updateItineraryDay(index, 'accommodation', e.target.value)} placeholder="Lodge or camp"/>
                </label>
                <label>Notes / arrangements
                  <textarea rows={2} value={day.notes} onChange={e => updateItineraryDay(index, 'notes', e.target.value)} placeholder="Meals, transfers, timings and other details"/>
                </label>
                <label>Estimated cost ({itineraryDraft.currency})
                  <input type="number" min="0" value={day.estimatedCost} onChange={e => updateItineraryDay(index, 'estimatedCost', e.target.value)}/>
                </label>
              </article>
            ))}

            <div className="admin-item-actions">
              <button type="button" className="admin-light-btn" onClick={() => setItineraryDraft(prev => ({ ...prev, days: [...prev.days, { day: prev.days.length + 1, destination: '', activities: '', accommodation: '', notes: '', estimatedCost: '' }] }))}>Add itinerary day</button>
              <button type="button" className="admin-primary" disabled={actionBusy !== ''} onClick={() => saveItinerary(false)}>Save itinerary draft</button>
              <button type="button" className="admin-primary" disabled={actionBusy !== '' || itineraryDraft.days.length === 0} onClick={() => saveItinerary(true)}>Send itinerary to customer</button>
            </div>
            {itineraryMessage && <p className="admin-muted">{itineraryMessage}</p>}
          </section>

          {selectedEnquiry.message && <>
            <h3>Additional message</h3>
            <p className="admin-enquiry-message">{selectedEnquiry.message}</p>
          </>}

          <h3>Customer conversation</h3>
          <p className="admin-muted">These replies are visible to the customer in their account.</p>
          <div className="admin-enquiry-replies">
            {selectedEnquiry.replies?.length
              ? selectedEnquiry.replies.map((reply, index) => (
                <article key={`${reply.createdAt}-${index}`}>
                  <b>{reply.senderName || 'Splinder Safaris Team'}</b>
                  <p>{reply.message}</p>
                  <small>{new Date(reply.createdAt).toLocaleString()}</small>
                </article>
              ))
              : <p className="admin-muted">No replies sent yet.</p>}
          </div>
          <textarea
            className="admin-enquiry-notes"
            rows={4}
            maxLength={3000}
            value={replyDraft}
            onChange={event => { setReplyDraft(event.target.value); setReplySendMessage('') }}
            placeholder="Write a message to the customer..."
          />
          <div className="admin-item-actions">
            <button
              className="admin-primary"
              disabled={actionBusy !== '' || !replyDraft.trim()}
              onClick={sendEnquiryReply}
            >
              {actionBusy === 'enquiry-reply' ? 'Sending...' : 'Send customer reply'}
            </button>
          </div>
          {replySendMessage && (
            <p style={{ color: replySendMessage.startsWith('Send failed') ? '#dc2626' : '#15803d', fontWeight: 600, marginTop: 8 }}>
              {replySendMessage}
            </p>
          )}

          <h3>Internal admin notes</h3>
          <p className="admin-muted">These notes are for your team and are not sent to the customer.</p>
          <textarea
            className="admin-enquiry-notes"
            rows={5}
            value={enquiryNote}
            onChange={event => { setEnquiryNote(event.target.value); setNoteSaveMessage('') }}
            placeholder="Record customer discussions, availability checks and planning decisions..."
          />
          {noteSaveMessage && (
            <p style={{ color: noteSaveMessage.startsWith('Save failed') ? '#dc2626' : '#15803d', fontWeight: 600, marginTop: 8 }}>
              {noteSaveMessage}
            </p>
          )}
          <div className="admin-item-actions">
            <button className="admin-primary" disabled={actionBusy !== ''} onClick={saveEnquiryNotes}>
              {actionBusy === 'enquiry-notes' ? 'Saving...' : 'Save admin notes'}
            </button>
            <button className="admin-light-btn" onClick={() => setSelectedEnquiry(null)}>Close</button>
          </div>
        </section>
      </div>
    )}
    <footer className="admin-footer">Splinder Safaris Admin · Keep customer information confidential.</footer></main></div>
}

function EnquiryTable({ enquiries, onStatus, onOpen }: {
  enquiries: Enquiry[]
  onStatus: (id: string, status: string) => void
  onOpen: (enquiry: Enquiry) => void
}) {
  if (!enquiries.length) return <div className="admin-empty">No enquiries received yet. New website requests will appear here.</div>

  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr><th>Traveller</th><th>Safari interest</th><th>Travel date</th><th>Received</th><th>Status</th></tr>
        </thead>
        <tbody>
          {enquiries.map(e => (
            <tr key={e._id}>
              <td>
                <b>{e.name}</b>
                <small>{e.email}{e.phone ? ` · ${e.phone}` : ''}</small>
                <button className="admin-enquiry-open" onClick={() => onOpen(e)}>View & manage →</button>
              </td>
              <td>
                {e.safari}
                <small>{e.travellers}</small>
                {e.safariPlan && (
                  <details className="admin-safari-plan">
                    <summary>View complete safari request</summary>
                    <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: '360px' }}>
                      {JSON.stringify(e.safariPlan, null, 2)}
                    </pre>
                  </details>
                )}
                {e.message && <small>Additional message: {e.message}</small>}
              </td>
              <td>{e.travelDate ? new Date(e.travelDate).toLocaleDateString() : 'Flexible'}</td>
              <td>{new Date(e.createdAt).toLocaleDateString()}</td>
              <td>
                <select value={e.status} onChange={event => onStatus(e._id, event.target.value)} aria-label={`Status for ${e.name}`}>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="quoted">Quoted</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="closed">Closed</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}


function PlanValue({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') {
    return <span className="admin-plan-empty">Not specified</span>
  }

  if (Array.isArray(value)) {
    if (!value.length) return <span className="admin-plan-empty">None selected</span>
    return <ul className="admin-plan-list">{value.map((item, index) => (
      <li key={index}><PlanValue value={item}/></li>
    ))}</ul>
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (!entries.length) return <span className="admin-plan-empty">No details</span>
    return (
      <div className="admin-plan-grid">
        {entries.map(([key, item]) => (
          <div className="admin-plan-field" key={key}>
            <small>{key.replace(/([A-Z])/g, ' $1').replace(/[_-]/g, ' ').replace(/^./, c => c.toUpperCase())}</small>
            <PlanValue value={item}/>
          </div>
        ))}
      </div>
    )
  }

  if (typeof value === 'boolean') return <span>{value ? 'Yes' : 'No'}</span>
  return <span>{String(value)}</span>
}
