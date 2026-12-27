import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Link } from 'react-router-dom'
import { Check, Clock3, LogOut, MapPin, Printer, Settings, Volume2 } from 'lucide-react'
import { isSupabaseConfigured, supabase, type DeliverySettingsRow, type Json } from '../lib/supabase'
import { loadDeliverySettings, updateDeliverySettings, type DeliverySettingsInput } from '../services/delivery'
import {
  checkStaffAdmin,
  checkStaffAccess,
  loadStaffMenuItems,
  loadStaffOrders,
  signInStaff,
  signOutStaff,
  updateMenuAvailability,
  updateStaffOrderStatus,
  type StaffMenuItem,
  type StaffOrder,
  type StaffOrderStatus,
} from '../services/staff'

const orderActions: Record<string, Array<{ label: string; status: StaffOrderStatus }>> = {
  new: [
    { label: 'Accept', status: 'accepted' },
    { label: 'Reject', status: 'rejected' },
  ],
  accepted: [{ label: 'Preparing', status: 'preparing' }],
  preparing: [{ label: 'Ready', status: 'ready' }],
  out_for_delivery: [{ label: 'Completed', status: 'completed' }],
  ready: [{ label: 'Completed', status: 'completed' }],
}

const statusLabels: Record<string, string> = {
  new: 'New',
  accepted: 'Accepted',
  rejected: 'Rejected',
  preparing: 'Preparing',
  ready: 'Ready',
  out_for_delivery: 'Out for delivery',
  completed: 'Completed',
}

const deliverySettingFields: Array<{
  key: keyof DeliverySettingsInput
  label: string
  step: string
  min: number
  max?: number
}> = [
  { key: 'shop_latitude', label: 'Shop latitude', step: '0.0000001', min: -90, max: 90 },
  { key: 'shop_longitude', label: 'Shop longitude', step: '0.0000001', min: -180, max: 180 },
  { key: 'max_delivery_km', label: 'Delivery radius (km)', step: '0.1', min: 0.1, max: 50 },
  { key: 'first_tier_max_km', label: 'First tier distance (km)', step: '0.1', min: 0.1 },
  { key: 'first_tier_charge', label: 'First tier charge (₹)', step: '1', min: 0 },
  { key: 'second_tier_charge', label: 'Second tier charge (₹)', step: '1', min: 0 },
  { key: 'free_delivery_min_food_total', label: 'Free delivery from food total (₹)', step: '1', min: 1 },
  { key: 'minimum_food_total', label: 'Minimum food total (₹)', step: '1', min: 1 },
]

function getErrorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Something went wrong. Please try again.'
}

function mergeOrders(current: StaffOrder[], incoming: StaffOrder[]): StaffOrder[] {
  const ordersById = new Map(current.map(order => [order.id, order]))
  for (const order of incoming) ordersById.set(order.id, order)
  return [...ordersById.values()]
    .sort((left, right) => right.created_at.localeCompare(left.created_at))
    .slice(0, 100)
}

function getOrderLines(items: Json): Array<{ name: string; quantity: number; unitPrice: number }> {
  if (!Array.isArray(items)) return []

  return items.flatMap(item => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return []
    const name = item.name
    const quantity = item.quantity
    const unitPrice = item.unit_price
    if (typeof name !== 'string' || typeof quantity !== 'number' || typeof unitPrice !== 'number') return []
    return [{ name, quantity, unitPrice }]
  })
}

function OrderCard({
  order,
  updating,
  onStatusChange,
  onPrint,
}: {
  order: StaffOrder
  updating: boolean
  onStatusChange: (order: StaffOrder, status: StaffOrderStatus) => void
  onPrint: (order: StaffOrder) => void
}) {
  const lines = getOrderLines(order.items)
  const actions = order.status === 'ready' && order.fulfillment === 'Delivery'
    ? [{ label: 'Out for delivery', status: 'out_for_delivery' as const }]
    : orderActions[order.status] ?? (order.status === 'ready' ? [{ label: 'Completed', status: 'completed' as const }] : [])
  const mapUrl = order.customer_latitude === null || order.customer_longitude === null
    ? null
    : `https://www.google.com/maps?q=${order.customer_latitude},${order.customer_longitude}`

  return (
    <article className={`staff-order-card status-${order.status}`}>
      <header className="staff-order-card-header">
        <div>
          <span className={`staff-status-badge status-${order.status}`}>
            {statusLabels[order.status] ?? order.status}
          </span>
          <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleString('en-IN')}</time>
        </div>
        <strong>₹{order.total}</strong>
      </header>
      <div className="staff-customer">
        <h3>{order.customer_name}</h3>
        <a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>
      </div>
      <p className="staff-fulfillment">{order.fulfillment}</p>
      {order.fulfillment === 'Delivery' && order.delivery_address && (
        <div className="staff-delivery-details">
          <strong className="staff-delivery-review">Review address and landmark before accepting</strong>
          <p><strong>Address:</strong> {order.delivery_address}</p>
          <p><strong>Landmark:</strong> {order.delivery_landmark || 'Missing'}</p>
          {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer"><MapPin size={14} /> Open customer location</a>}
          <p><strong>Distance:</strong> {order.delivery_distance_km === null ? 'Not available' : `${order.delivery_distance_km.toFixed(2)} km`}</p>
          <p><strong>Payment:</strong> {order.payment_method === 'upi_on_delivery' ? 'UPI on delivery' : 'Cash on delivery'}</p>
          <p><strong>Food:</strong> ₹{order.subtotal} · <strong>Delivery:</strong> {order.delivery_charge === 0 ? 'Free' : `₹${order.delivery_charge}`} · <strong>Total:</strong> ₹{order.total}</p>
        </div>
      )}
      <ul className="staff-order-lines">
        {lines.map((line, index) => (
          <li key={`${line.name}-${index}`}>
            <span>{line.name} × {line.quantity}</span>
            <span>₹{line.unitPrice * line.quantity}</span>
          </li>
        ))}
      </ul>
      {order.notes.trim() && <p className="staff-order-notes"><strong>Kitchen notes:</strong> {order.notes}</p>}
      <div className="staff-order-actions">
        {actions.map(action => (
          <button
            key={action.status}
            type="button"
            className={`staff-action-${action.status}`}
            disabled={updating}
            onClick={() => onStatusChange(order, action.status)}
          >
            {action.label}
          </button>
        ))}
        <button type="button" className="staff-action-print" onClick={() => onPrint(order)}>
          <Printer size={14} /> Print KOT
        </button>
      </div>
    </article>
  )
}

function KotReceipt({ order }: { order: StaffOrder }) {
  const lines = getOrderLines(order.items)
  const orderTime = new Date(order.created_at)
  const mapUrl = order.customer_latitude === null || order.customer_longitude === null
    ? null
    : `https://www.google.com/maps?q=${order.customer_latitude},${order.customer_longitude}`

  return (
    <article className="kot-receipt">
      <header className="kot-receipt-header">
        <strong>URBANSPICE.CO</strong>
        <span>KITCHEN ORDER TICKET</span>
      </header>
      <div className="kot-order-number">ORDER #{order.order_number}</div>
      <div className="kot-order-meta">
        <span>Time</span>
        <time dateTime={order.created_at}>{orderTime.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</time>
      </div>
      <div className="kot-order-meta">
        <span>Customer</span>
        <strong>{order.customer_name}</strong>
      </div>
      <div className="kot-order-items">
        {lines.map((line, index) => (
          <div className="kot-order-item" key={`${line.name}-${index}`}>
            <strong>{line.quantity} ×</strong>
            <span>{line.name}</span>
          </div>
        ))}
      </div>
      <section className="kot-order-notes">
        <strong>NOTES</strong>
        <p>{order.notes.trim() || 'None'}</p>
      </section>
      {order.fulfillment === 'Delivery' && (
        <section className="kot-order-delivery">
          <strong>DELIVERY</strong>
          <p><b>Address:</b> {order.delivery_address}</p>
          <p><b>Landmark:</b> {order.delivery_landmark || 'Missing'}</p>
          <p><b>Distance:</b> {order.delivery_distance_km === null ? 'Not available' : `${order.delivery_distance_km.toFixed(2)} km`}</p>
          <p><b>Payment:</b> {order.payment_method === 'upi_on_delivery' ? 'UPI on delivery' : 'Cash on delivery'}</p>
          <p><b>Food:</b> ₹{order.subtotal}</p>
          <p><b>Delivery:</b> {order.delivery_charge === 0 ? 'Free' : `₹${order.delivery_charge}`}</p>
          <p><b>Total:</b> ₹{order.total}</p>
          {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer">Map: maps.google.com/?q={order.customer_latitude},{order.customer_longitude}</a>}
        </section>
      )}
      <footer>UrbanSpice.co · Order #{order.order_number}</footer>
    </article>
  )
}

function DeliverySettingsPanel({
  settings,
  isAdmin,
  onUpdated,
}: {
  settings: DeliverySettingsRow | null
  isAdmin: boolean
  onUpdated: (settings: DeliverySettingsRow) => void
}) {
  const [draft, setDraft] = useState<DeliverySettingsInput | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [savedMessage, setSavedMessage] = useState('')

  useEffect(() => {
    if (!settings) return
    setDraft({
      shop_latitude: settings.shop_latitude,
      shop_longitude: settings.shop_longitude,
      max_delivery_km: settings.max_delivery_km,
      first_tier_max_km: settings.first_tier_max_km,
      first_tier_charge: settings.first_tier_charge,
      second_tier_charge: settings.second_tier_charge,
      free_delivery_min_food_total: settings.free_delivery_min_food_total,
      minimum_food_total: settings.minimum_food_total,
    })
  }, [settings])

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return
    setSaving(true)
    setError('')
    setSavedMessage('')
    try {
      const updated = await updateDeliverySettings(draft)
      onUpdated(updated)
      setSavedMessage('Delivery settings saved.')
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="staff-panel staff-delivery-settings">
      <div className="staff-panel-heading">
        <div>
          <p className="staff-eyebrow">Delivery policy</p>
          <h2>Delivery settings</h2>
        </div>
        <Settings size={21} aria-hidden="true" />
      </div>
      {!settings || !draft ? (
        <p className="staff-loading" role="status">Loading delivery settings...</p>
      ) : (
        <>
          <p className="staff-settings-summary">
            {settings.max_delivery_km} km radius · ₹{settings.first_tier_charge} up to {settings.first_tier_max_km} km · ₹{settings.second_tier_charge} up to {settings.max_delivery_km} km · free from ₹{settings.free_delivery_min_food_total} food total · ₹{settings.minimum_food_total} minimum.
          </p>
          {isAdmin ? (
            <form className="staff-settings-form" onSubmit={event => { void handleSave(event) }}>
              {deliverySettingFields.map(field => (
                <label key={field.key}>
                  {field.label}
                  <input
                    type="number"
                    step={field.step}
                    min={field.min}
                    max={field.max}
                    value={draft[field.key]}
                    onChange={event => setDraft(current => current
                      ? { ...current, [field.key]: event.target.valueAsNumber }
                      : current)}
                    required
                  />
                </label>
              ))}
              {error && <p className="staff-error" role="alert">{error}</p>}
              {savedMessage && <p className="staff-settings-saved" role="status">{savedMessage}</p>}
              <button type="submit" className="staff-action-save-settings" disabled={saving}>
                {saving ? 'Saving…' : 'Save delivery settings'}
              </button>
            </form>
          ) : (
            <p className="staff-settings-readonly">Only designated staff admins can edit these values.</p>
          )}
        </>
      )}
    </section>
  )
}

function MenuAvailabilityRow({
  item,
  updating,
  onToggle,
}: {
  item: StaffMenuItem
  updating: boolean
  onToggle: (item: StaffMenuItem) => void
}) {
  return (
    <div className="staff-menu-row">
      <div>
        <strong>{item.name}</strong>
        <span>{item.category} · ₹{item.price}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!item.is_available}
        aria-label={`${item.name}: ${item.is_available ? 'available' : 'sold out'}`}
        className={item.is_available ? 'staff-availability-switch' : 'staff-availability-switch sold-out'}
        disabled={updating}
        onClick={() => onToggle(item)}
      >
        <span className="staff-switch-track"><span /></span>
        {item.is_available ? 'Available' : 'Sold out'}
      </button>
    </div>
  )
}

export default function StaffPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [access, setAccess] = useState<'checking' | 'approved' | 'denied' | 'error'>('checking')
  const [isAdmin, setIsAdmin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [loginPending, setLoginPending] = useState(false)
  const [orders, setOrders] = useState<StaffOrder[]>([])
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettingsRow | null>(null)
  const [kotPreviewOrder, setKotPreviewOrder] = useState<StaffOrder | null>(null)
  const [menuItems, setMenuItems] = useState<StaffMenuItem[]>([])
  const [dashboardError, setDashboardError] = useState('')
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null)
  const [updatingMenuId, setUpdatingMenuId] = useState<string | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'connected' | 'error'>('connecting')
  const audioContext = useRef<AudioContext | null>(null)
  const soundEnabledRef = useRef(false)

  useEffect(() => {
    document.body.classList.toggle('printing-kot', kotPreviewOrder !== null)
    return () => document.body.classList.remove('printing-kot')
  }, [kotPreviewOrder])

  useEffect(() => {
    if (!supabase) return

    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setAuthError('')
        setSession(nextSession)
      }
    })

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) {
        setAuthError(error.message)
        setSession(null)
        return
      }
      setSession(data.session)
    })

    return () => {
      active = false
      subscription.unsubscribe()
      if (audioContext.current) void audioContext.current.close()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !session) {
      if (!session) {
        setOrders([])
        setMenuItems([])
        setDeliverySettings(null)
        setIsAdmin(false)
      }
      return
    }

    let active = true
    setAccess('checking')
    setAuthError('')
    void Promise.all([checkStaffAccess(), checkStaffAdmin()])
      .then(([approved, admin]) => {
        if (!active) return
        setIsAdmin(approved && admin)
        setAccess(approved ? 'approved' : 'denied')
      })
      .catch(cause => {
        if (!active) return
        setAuthError(getErrorMessage(cause))
        setAccess('error')
      })

    return () => {
      active = false
    }
  }, [session])

  useEffect(() => {
    if (!supabase || access !== 'approved' || !session) return

    const client = supabase
    let active = true
    setDashboardLoading(true)
    setDashboardError('')

    const refreshOrders = () => {
      void loadStaffOrders()
        .then(rows => {
          if (active) setOrders(current => mergeOrders(current, rows))
        })
        .catch(cause => {
          if (active) setDashboardError(getErrorMessage(cause))
        })
    }

    void Promise.all([loadStaffOrders(), loadStaffMenuItems(), loadDeliverySettings()])
      .then(([loadedOrders, loadedMenu, loadedDeliverySettings]) => {
        if (!active) return
        setOrders(current => mergeOrders(current, loadedOrders))
        setMenuItems(loadedMenu)
        setDeliverySettings(loadedDeliverySettings)
      })
      .catch(cause => {
        if (active) setDashboardError(getErrorMessage(cause))
      })
      .finally(() => {
        if (active) setDashboardLoading(false)
      })

    const channel = client
      .channel(`urban-spice-staff-${session.user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, () => {
        if (soundEnabledRef.current) playNewOrderSound()
        refreshOrders()
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, refreshOrders)
      .subscribe((status, error) => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus('error')
          setDashboardError(error?.message ?? 'Live order updates are unavailable.')
        } else {
          setRealtimeStatus('connecting')
        }
      })

    return () => {
      active = false
      setRealtimeStatus('connecting')
      void client.removeChannel(channel)
    }
  }, [access, session])

  function playNewOrderSound() {
    const context = audioContext.current
    if (!context || context.state === 'closed') return
    if (context.state === 'suspended') void context.resume()

    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.32)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.34)
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoginPending(true)
    setAuthError('')
    try {
      const nextSession = await signInStaff(email.trim(), password)
      setSession(nextSession)
    } catch (cause) {
      setAuthError(getErrorMessage(cause))
    } finally {
      setLoginPending(false)
    }
  }

  async function handleSignOut() {
    setAuthError('')
    try {
      await signOutStaff()
      setSession(null)
      setIsAdmin(false)
      soundEnabledRef.current = false
      setSoundEnabled(false)
      if (audioContext.current) {
        await audioContext.current.close()
        audioContext.current = null
      }
    } catch (cause) {
      setAuthError(getErrorMessage(cause))
    }
  }

  async function handleEnableSound() {
    if (typeof window.AudioContext === 'undefined') {
      setDashboardError('This browser does not support order notification sound.')
      return
    }

    try {
      audioContext.current ??= new window.AudioContext()
      await audioContext.current.resume()
      soundEnabledRef.current = true
      setSoundEnabled(true)
      playNewOrderSound()
    } catch (cause) {
      setDashboardError(`Could not enable sound: ${getErrorMessage(cause)}`)
    }
  }

  async function handleOrderStatus(order: StaffOrder, status: StaffOrderStatus) {
    const addressReviewed = order.fulfillment === 'Delivery' && order.status === 'new' && status === 'accepted'
    if (
      addressReviewed &&
      !window.confirm(`Confirm you reviewed the delivery address and landmark before accepting?\n\n${order.delivery_address}\nLandmark: ${order.delivery_landmark || 'Missing'}`)
    ) {
      return
    }

    setUpdatingOrderId(order.id)
    setDashboardError('')
    try {
      const confirmedStatus = await updateStaffOrderStatus(order.id, status, addressReviewed)
      setOrders(current => current.map(existing =>
        existing.id === order.id ? { ...existing, status: confirmedStatus } : existing
      ))
    } catch (cause) {
      setDashboardError(getErrorMessage(cause))
    } finally {
      setUpdatingOrderId(null)
    }
  }

  async function handleMenuAvailability(item: StaffMenuItem) {
    const nextAvailability = !item.is_available
    setUpdatingMenuId(item.id)
    setDashboardError('')
    try {
      await updateMenuAvailability(item.id, nextAvailability)
      setMenuItems(current => current.map(existing =>
        existing.id === item.id ? { ...existing, is_available: nextAvailability } : existing
      ))
    } catch (cause) {
      setDashboardError(getErrorMessage(cause))
    } finally {
      setUpdatingMenuId(null)
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="staff-page">
        <section className="staff-login-card">
          <h1>Staff sign in</h1>
          <p>Staff access is not configured for this site.</p>
          <Link to="/">Return to UrbanSpice</Link>
        </section>
      </main>
    )
  }

  if (session === undefined || (session && access === 'checking')) {
    return <main className="staff-page"><p className="staff-loading" role="status">Checking staff access...</p></main>
  }

  if (!session) {
    return (
      <main className="staff-page">
        <section className="staff-login-card">
          <Link className="staff-home-link" to="/">UrbanSpice.co</Link>
          <p className="staff-eyebrow">Team portal</p>
          <h1>Staff sign in</h1>
          <p>Sign in with an approved staff account to manage orders and menu availability.</p>
          <form className="staff-login-form" onSubmit={event => { void handleLogin(event) }}>
            <label>Email<input type="email" value={email} autoComplete="username" onChange={event => setEmail(event.target.value)} required /></label>
            <label>Password<input type="password" value={password} autoComplete="current-password" onChange={event => setPassword(event.target.value)} required /></label>
            {authError && <p className="staff-error" role="alert">{authError}</p>}
            <button type="submit" disabled={loginPending}>{loginPending ? 'Signing in...' : 'Sign in'}</button>
          </form>
          <Link className="staff-back-link" to="/">Back to website</Link>
        </section>
      </main>
    )
  }

  if (access === 'denied' || access === 'error') {
    return (
      <main className="staff-page">
        <section className="staff-login-card">
          <Link className="staff-home-link" to="/">UrbanSpice.co</Link>
          <p className="staff-eyebrow">Team portal</p>
          <h1>Staff access required</h1>
          <p>{access === 'denied' ? 'This account has not been approved for staff access.' : authError}</p>
          <button className="staff-secondary-button" type="button" onClick={() => { void handleSignOut() }}>
            <LogOut size={17} /> Sign out
          </button>
          {authError && <p className="staff-error" role="alert">{authError}</p>}
        </section>
      </main>
    )
  }

  const newOrderCount = orders.filter(order => order.status === 'new').length

  return (
    <main className="staff-page">
      <div className="staff-dashboard">
        <header className="staff-dashboard-header">
          <div>
            <Link className="staff-home-link" to="/">UrbanSpice.co</Link>
            <p className="staff-eyebrow">Team portal</p>
            <h1>Order dashboard</h1>
            <p className="staff-live-status">
              <span className={realtimeStatus === 'connected' ? 'staff-live-dot connected' : 'staff-live-dot'} />
              {realtimeStatus === 'connected' ? 'Live order updates connected' : realtimeStatus === 'error' ? 'Live updates disconnected' : 'Connecting to live orders...'}
            </p>
          </div>
          <div className="staff-header-actions">
            <button type="button" className="staff-secondary-button" onClick={() => { void handleEnableSound() }}>
              <Volume2 size={17} /> {soundEnabled ? 'Sound enabled' : 'Enable sound'}
            </button>
            <button type="button" className="staff-secondary-button" onClick={() => { void handleSignOut() }}>
              <LogOut size={17} /> Sign out
            </button>
          </div>
        </header>

        {authError && <p className="staff-error" role="alert">{authError}</p>}
        {dashboardError && <p className="staff-error" role="alert">{dashboardError}</p>}

        <div className="staff-dashboard-grid">
          <section className="staff-panel">
            <div className="staff-panel-heading">
              <div>
                <p className="staff-eyebrow">Incoming</p>
                <h2>Orders <span>{newOrderCount} new</span></h2>
              </div>
              <Clock3 size={21} aria-hidden="true" />
            </div>
            {dashboardLoading && orders.length === 0 ? (
              <p className="staff-loading" role="status">Loading orders...</p>
            ) : orders.length === 0 ? (
              <p className="staff-empty">No orders yet. New orders will appear here live.</p>
            ) : (
              <div className="staff-order-list">
                {orders.map(order => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    updating={updatingOrderId === order.id}
                    onStatusChange={(selectedOrder, status) => { void handleOrderStatus(selectedOrder, status) }}
                    onPrint={setKotPreviewOrder}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="staff-panel">
            <div className="staff-panel-heading">
              <div>
                <p className="staff-eyebrow">Menu controls</p>
                <h2>Availability</h2>
              </div>
              <Check size={21} aria-hidden="true" />
            </div>
            {dashboardLoading && menuItems.length === 0 ? (
              <p className="staff-loading" role="status">Loading menu...</p>
            ) : menuItems.length === 0 ? (
              <p className="staff-empty">No menu items found.</p>
            ) : (
              <div className="staff-menu-list">
                {menuItems.map(item => (
                  <MenuAvailabilityRow
                    key={item.id}
                    item={item}
                    updating={updatingMenuId === item.id}
                    onToggle={selectedItem => { void handleMenuAvailability(selectedItem) }}
                  />
                ))}
              </div>
            )}
          </section>
          <DeliverySettingsPanel
            settings={deliverySettings}
            isAdmin={isAdmin}
            onUpdated={setDeliverySettings}
          />
        </div>
        <p className="staff-dashboard-footnote">Only approved staff accounts can access this dashboard. Keep this page open to hear new-order alerts.</p>
      </div>
      {kotPreviewOrder && (
        <div className="kot-preview-overlay">
          <section className="kot-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="kot-preview-title">
            <div className="kot-preview-toolbar">
              <h2 id="kot-preview-title">KOT print preview · 80 mm</h2>
              <button type="button" className="staff-secondary-button" onClick={() => window.print()}>
                <Printer size={16} /> Print KOT
              </button>
              <button type="button" className="staff-secondary-button" onClick={() => setKotPreviewOrder(null)}>Close preview</button>
            </div>
            <KotReceipt order={kotPreviewOrder} />
          </section>
        </div>
      )}
    </main>
  )
}
