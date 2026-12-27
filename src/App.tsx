import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Link, Route, Routes } from 'react-router-dom'
import {
  ArrowRight, ChevronRight, Clock3, Camera, MapPin, Menu as MenuIcon,
  Minus, Phone, Plus, Search, ShoppingBag, Trash2, UtensilsCrossed, X,
  Mail, GitBranch, Globe, CircleUserRound,
} from 'lucide-react'
import { categories, type MenuCategory, type MenuItem } from './data/menuData'
import { grandOpeningPromotion } from './data/promotions'
import { businessInfo } from './data/businessInfo'
import { useCart, type CartItem } from './hooks/useCart'
import { useMenu } from './hooks/useMenu'
import { isSupabaseConfigured, type DeliverySettingsRow } from './lib/supabase'
import { createOrder } from './services/ordering'
import { loadDeliverySettings } from './services/delivery'
import QRCodePage from './pages/QRCodePage'
import StaffPage from './pages/StaffPage'

const {
  address,
  instagramUrl,
  mapUrl,
  phoneHref: phoneUrl,
  phoneNumber,
  whatsappNumber: whatsappPlaceholder,
} = businessInfo

function Brand({ light = false }: { light?: boolean }) {
  return (
    <a className="brand" href="#home" aria-label="UrbanSpice.co home">
      <span className="brand-mark" aria-hidden="true"><UtensilsCrossed size={19} /></span>
      <span className={light ? 'brand-text light' : 'brand-text'}>Urban<span>Spice</span><b>.co</b></span>
    </a>
  )
}

function Navbar({ cartCount, onCart }: { cartCount: number; onCart: () => void }) {
  const [open, setOpen] = useState(false)
  const links = [
    ['Home', 'home'], ['About', 'about'], ['Menu', 'menu'],
    ['Gallery', 'gallery'], ['Location', 'contact'],
  ]
  return (
    <header className="navbar">
      <div className="container nav-inner">
        <Brand />
        <nav className={open ? 'nav-links open' : 'nav-links'} aria-label="Main navigation">
          {links.map(([label, id]) => (
            <a key={id} href={`#${id}`} onClick={() => setOpen(false)}>{label}</a>
          ))}
        </nav>
        <div className="nav-actions">
          <a className="instagram-nav" href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="UrbanSpice.co on Instagram"><Camera size={19} /></a>
          <button className="cart-button" onClick={onCart} aria-label={`Open cart with ${cartCount} items`}>
            <ShoppingBag size={20} /><span>{cartCount}</span>
          </button>
          <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation">
            {open ? <X /> : <MenuIcon />}
          </button>
        </div>
      </div>
    </header>
  )
}

function Hero({ onCart, onlineOrdering }: { onCart: () => void; onlineOrdering: boolean }) {
  return (
    <section className="hero" id="home">
      <div className="hero-overlay" />
      <motion.div className="container hero-content" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7 }}>
        <p className="eyebrow">Jeedimetla · Hyderabad</p>
        {grandOpeningPromotion.enabled && (
          <div className="opening-banner">
            <span>Grand Opening</span>
            <strong>{grandOpeningPromotion.dateLabel}</strong>
          </div>
        )}
        <h1>Craving Something <em>Delicious?</em></h1>
        <p className="hero-subtitle">Explore delicious rolls, crispy momos, sandwiches and more.</p>
        <div className="hero-actions">
          <a className="button primary" href="#menu">Explore Menu <ArrowRight size={18} /></a>
          <button className="button whatsapp" onClick={onCart}>
            {onlineOrdering ? 'Start Online Order' : 'Order on WhatsApp'}
          </button>
          <a className="button ghost" href="#contact"><MapPin size={18} /> Find Our Location</a>
        </div>
      </motion.div>
    </section>
  )
}

function About() {
  return (
    <section className="section about" id="about">
      <div className="container about-grid">
        <motion.div className="about-image" initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
          <img src="https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1000&q=82" alt="Representative freshly prepared fast food" loading="lazy" />
          <div className="image-badge"><strong>Fresh</strong><span>Bold flavours</span></div>
        </motion.div>
        <motion.div initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
          <p className="section-kicker">Our Story</p>
          <h2>Fast food with a flavour-first attitude.</h2>
          <p className="lead">Welcome to UrbanSpice.co, your neighbourhood destination for delicious and flavour-packed fast food in Jeedimetla, Hyderabad. Discover exciting food choices, from crispy momos and flavourful rolls to delicious sandwiches, fries and more.</p>
          <div className="feature-row">
            <div><strong>Halal</strong><span>Chicken</span></div>
            <div><strong>Fresh</strong><span>Made to order</span></div>
            <div><strong>Local</strong><span>Jeedimetla</span></div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function MenuCard({ item, onAdd }: { item: MenuItem; onAdd: (item: MenuItem) => void }) {
  return (
    <motion.article className="menu-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="menu-card-image">
        <img src={item.image} alt={`Representative photo for ${item.name}`} loading="lazy" />
        {item.mustTry && <span className="must-badge">Must Try</span>}
        <span className={item.veg ? 'diet veg' : 'diet nonveg'} title={item.veg ? 'Vegetarian' : 'Non-vegetarian'}>
          <i />
        </span>
      </div>
      <div className="menu-card-body">
        <p className="menu-category">{item.category}</p>
        <h3>{item.name}</h3>
        <p className="menu-description">{item.description}</p>
        <div className="menu-card-footer">
          <strong>₹{item.price}</strong>
          <button onClick={() => onAdd(item)} aria-label={`Add ${item.name} to cart`}><Plus size={18} /> Add</button>
        </div>
      </div>
    </motion.article>
  )
}

function MenuSection({
  items,
  status,
  error,
  onAdd,
}: {
  items: MenuItem[]
  status: 'loading' | 'ready' | 'error'
  error: string
  onAdd: (item: MenuItem) => void
}) {
  const [category, setCategory] = useState<'All' | MenuCategory>('All')
  const [query, setQuery] = useState('')
  const visible = useMemo(() => (status === 'ready' ? items : []).filter(item =>
    (category === 'All' || item.category === category) &&
    item.name.toLowerCase().includes(query.toLowerCase())
  ), [category, items, query, status])

  return (
    <section className="section menu-section" id="menu">
      <div className="container">
        <div className="section-heading centered">
          <p className="section-kicker">Full Menu</p>
          <h2>Find your next favourite.</h2>
        </div>
        <div className="menu-tools">
          <label className="search-box">
            <Search size={18} />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the menu..." aria-label="Search menu" />
          </label>
        </div>
        <div className="category-scroller" aria-label="Menu categories">
          {categories.map(item => (
            <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        {status === 'loading' && <div className="empty-state" role="status">Loading the current menu...</div>}
        {status === 'error' && <div className="empty-state" role="alert">{error}</div>}
        {status === 'ready' && items.length === 0 && (
          <div className="empty-state">The online menu is not available yet. Please contact the restaurant.</div>
        )}
        {status === 'ready' && items.length > 0 && (
          <>
            <p className="result-count">{visible.length} item{visible.length === 1 ? '' : 's'}{query ? ` matching "${query}"` : ''}</p>
            <motion.div className="menu-grid" layout>
              {visible.map(item => <MenuCard key={item.id} item={item} onAdd={onAdd} />)}
            </motion.div>
            {visible.length === 0 && <div className="empty-state">No menu items found. Try another search.</div>}
          </>
        )}
      </div>
    </section>
  )
}

function Specials() {
  const cards = [
    { title: 'Must Try Specials', text: 'Discover the crowd favourites.', icon: '★' },
    { title: 'Veg Specials', text: 'Fresh vegetarian choices.', icon: '●' },
    { title: 'Non Veg Specials', text: 'Bold chicken and egg favourites.', icon: '◆' },
    { title: 'Halal Chicken', text: 'Halal chicken across our menu.', icon: '✓' },
  ]
  return (
    <section className="section specials">
      <div className="container">
        <div className="section-heading centered"><p className="section-kicker">What is Special</p><h2>Made for every craving.</h2></div>
        <div className="special-grid">
          {cards.map(card => (
            <motion.article key={card.title} whileHover={{ y: -6 }} className="special-card">
              <span>{card.icon}</span><h3>{card.title}</h3><p>{card.text}</p><a href="#menu">Explore <ChevronRight size={16} /></a>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  )
}

function GrandOpeningOffers() {
  if (!grandOpeningPromotion.enabled) return null

  return (
    <section className="opening-offers" id="opening-offers">
      <div className="container">
        <div className="section-heading centered">
          <p className="section-kicker">Grand Opening Specials</p>
          <h2>{grandOpeningPromotion.title}</h2>
          <p className="opening-date">Sunday, 20 December 2026</p>
        </div>
        <div className="opening-offer-grid">
          {grandOpeningPromotion.offers.map((offer, index) => (
            <motion.article
              className="opening-offer-card"
              key={offer.minimumBill}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * .08 }}
            >
              <span className="offer-accent">{offer.accent}</span>
              <p>Bills above</p>
              <strong>₹{offer.minimumBill}</strong>
              <h3>{offer.detail}</h3>
              <a href="#menu">Shop the Menu <ChevronRight size={16} /></a>
            </motion.article>
          ))}
        </div>
        <p className="offer-terms">{grandOpeningPromotion.terms}</p>
      </div>
    </section>
  )
}

function Gallery() {
  const gallery = [
    ['Veg Rolls', 'photo-1626700051175-6818013e1d4f'],
    ['Chicken Rolls', 'photo-1626776876729-bab4369a5a5a'],
    ['Fried Momos', 'photo-1496116218417-1a781b1c416c'],
    ['Chicken Momos', 'photo-1496116218417-1a781b1c416c'],
    ['Sandwiches', 'photo-1528735602780-2552fd46c7af'],
    ['French Fries', 'photo-1573080496219-bb080dd4f877'],
    ['Potato Twisters', 'photo-1630384060421-cb20d0e0649d'],
  ]
  return (
    <section className="section gallery-section" id="gallery">
      <div className="container">
        <div className="section-heading centered"><p className="section-kicker">Food Gallery</p><h2>A feast for the eyes.</h2></div>
        <p className="placeholder-note">Representative food photography — final product photos will be added after photography is available.</p>
        <div className="gallery-grid">
          {gallery.map(([title, photo], index) => (
            <figure className={index === 0 || index === 5 ? 'tall' : ''} key={title}>
              <img src={`https://images.unsplash.com/${photo}?auto=format&fit=crop&w=900&q=82`} alt={`Representative ${title.toLowerCase()} photo`} loading="lazy" />
              <figcaption>{title}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

function InstagramSection() {
  const posts = [
    ['Veg Rolls', 'photo-1626700051175-6818013e1d4f'],
    ['Fried Momos', 'photo-1496116218417-1a781b1c416c'],
    ['Chicken Rolls', 'photo-1626776876729-bab4369a5a5a'],
    ['Sandwiches', 'photo-1528735602780-2552fd46c7af'],
    ['French Fries', 'photo-1573080496219-bb080dd4f877'],
    ['Potato Twisters', 'photo-1630384060421-cb20d0e0649d'],
  ]
  return (
    <section className="instagram-section">
      <div className="container">
        <div className="instagram-heading">
          <div><p className="section-kicker">Instagram</p><h2>Follow UrbanSpice.co on Instagram</h2></div>
          <p>Discover our delicious food, latest updates, special offers and new arrivals.</p>
        </div>
        <div className="instagram-grid">
          {posts.map(([title, photo]) => (
            <a key={title} href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label={`View ${title} and follow UrbanSpice.co on Instagram`}>
              <img src={`https://images.unsplash.com/${photo}?auto=format&fit=crop&w=600&q=82`} alt={`Representative ${title.toLowerCase()} photo for UrbanSpice.co Instagram`} loading="lazy" />
              <span><Camera size={20} /></span>
            </a>
          ))}
        </div>
        <a className="instagram-button" href={instagramUrl} target="_blank" rel="noopener noreferrer"><Camera size={18} /> Follow Us on Instagram</a>
      </div>
    </section>
  )
}

function Reviews() {
  return (
    <section className="section reviews" id="reviews">
      <div className="container review-wrap">
        <div><p className="section-kicker">Customer Reviews</p><h2>Our reputation is still being served.</h2></div>
        <div className="review-placeholder">
          <div className="stars">★★★★★</div>
          <p>Verified Google customer reviews will appear here once connected.</p>
          <span>No ratings or reviews have been invented.</span>
        </div>
      </div>
    </section>
  )
}

function Contact() {
  return (
    <section className="section contact" id="contact">
      <div className="container contact-grid">
        <div>
          <p className="section-kicker">Visit Us</p><h2>Good food is closer than you think.</h2>
          <div className="contact-details">
            <div><MapPin /><span><strong>UrbanSpice.co</strong>{address}</span></div>
            <div><Phone /><span><strong>Phone</strong><a className="contact-phone" href={phoneUrl}>{phoneNumber}</a></span></div>
            <div><Clock3 /><span><strong>Opening Hours</strong><em>{businessInfo.openingHours || 'Hours not provided yet'}</em></span></div>
          </div>
          <div className="contact-actions">
            <a className="button primary" href={mapUrl} target="_blank" rel="noreferrer"><MapPin size={18} /> Open in Google Maps</a>
            <a className="button outline" href={whatsappPlaceholder ? `https://wa.me/${whatsappPlaceholder}` : '#cart-checkout'}><Phone size={18} /> WhatsApp</a>
          </div>
          <a className="contact-instagram" href={instagramUrl} target="_blank" rel="noopener noreferrer"><Camera size={17} /> @urbanspice.co</a>
        </div>
        <div className="map-card">
          <iframe title="UrbanSpice.co location map" src="https://www.google.com/maps?q=A-45%20HAL%20Raghavendra%20Colony%20Jeedimetla%20Hyderabad%20500067&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        </div>
      </div>
    </section>
  )
}

function CartDrawer({
  open,
  onClose,
  cart,
  catalog,
  onlineOrdering,
  menuReady,
}: {
  open: boolean
  onClose: () => void
  cart: ReturnType<typeof useCart>
  catalog: MenuItem[]
  onlineOrdering: boolean
  menuReady: boolean
}) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [landmark, setLandmark] = useState('')
  const [fulfillment, setFulfillment] = useState<'Takeaway' | 'Delivery'>('Takeaway')
  const [paymentMethod, setPaymentMethod] = useState<'cash_on_delivery' | 'upi_on_delivery'>('cash_on_delivery')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [customerLocation, setCustomerLocation] = useState<{ latitude: number; longitude: number } | null>(null)
  const [locationStatus, setLocationStatus] = useState<'idle' | 'requesting' | 'ready' | 'denied' | 'error' | 'unavailable'>('idle')
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettingsRow | null>(null)
  const [deliverySettingsError, setDeliverySettingsError] = useState('')
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const eligibleOffer = grandOpeningPromotion.enabled && !grandOpeningPromotion.stackOffers
    ? [...grandOpeningPromotion.offers].reverse().find(offer => cart.subtotal > offer.minimumBill)
    : undefined

  useEffect(() => {
    if (cart.items.length > 0) setConfirmation('')
  }, [cart.items.length])

  useEffect(() => {
    if (!onlineOrdering || fulfillment !== 'Delivery') return

    let active = true
    setDeliverySettings(null)
    setDeliverySettingsError('')
    void loadDeliverySettings()
      .then(settings => {
        if (active) setDeliverySettings(settings)
      })
      .catch(cause => {
        if (active) {
          setDeliverySettingsError(cause instanceof Error ? cause.message : 'Delivery settings could not be loaded.')
        }
      })

    return () => {
      active = false
    }
  }, [fulfillment, onlineOrdering])

  const requestDeliveryLocation = () => {
    setError('')
    setCustomerLocation(null)
    setLocationStatus('requesting')

    if (!navigator.geolocation) {
      setLocationStatus('unavailable')
      setError('This browser cannot share your location. Use WhatsApp to request delivery.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      position => {
        setCustomerLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
        setLocationStatus('ready')
      },
      cause => {
        setLocationStatus(cause.code === cause.PERMISSION_DENIED ? 'denied' : 'error')
        setError(cause.code === cause.PERMISSION_DENIED
          ? 'Location permission was denied. Online delivery needs your location; use WhatsApp instead.'
          : 'Could not get your location. Try again or use WhatsApp instead.')
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  }

  const validateOrderDetails = (isOnlineOrder = false) => {
    setError('')
    if (!name.trim() || !phone.trim()) {
      setError('Please enter your name and phone number.')
      return false
    }
    if (isOnlineOrder && !/^[0-9]{10}$/.test(phone)) {
      setError('Enter a 10-digit phone number for an online order.')
      return false
    }
    if (fulfillment === 'Delivery' && !deliveryAddress.trim()) {
      setError('Please enter a delivery address.')
      return false
    }
    if (fulfillment === 'Delivery' && !landmark.trim()) {
      setError('Please enter a nearby landmark for delivery.')
      return false
    }
    if (isOnlineOrder && fulfillment === 'Delivery' && !customerLocation) {
      setError('Allow location access before placing an online delivery order. WhatsApp is available if you cannot share location.')
      return false
    }
    if (isOnlineOrder && fulfillment === 'Delivery' && !deliverySettings) {
      setError(deliverySettingsError || 'Delivery settings are not available. Please use WhatsApp.')
      return false
    }
    if (
      isOnlineOrder &&
      fulfillment === 'Delivery' &&
      deliverySettings &&
      cart.subtotal < deliverySettings.minimum_food_total
    ) {
      setError(`Online delivery requires at least ₹${deliverySettings.minimum_food_total} in food items.`)
      return false
    }
    if (!cart.items.length) {
      setError('Your cart is empty.')
      return false
    }
    if (onlineOrdering && !menuReady) {
      setError('The menu is still loading. Please wait and try again.')
      return false
    }
    if (cart.unavailableCount > 0) {
      setError('Some items are no longer available. Remove them from your cart before ordering.')
      return false
    }
    return true
  }

  const sendOrderOnWhatsApp = () => {
    if (!validateOrderDetails()) return
    if (!whatsappPlaceholder) {
      setError('WhatsApp ordering is not configured yet. The restaurant owner needs to set VITE_WHATSAPP_NUMBER.')
      return
    }
    const lines = [
      'Hello UrbanSpice.co,',
      'I would like to place an order:',
      '',
      ...cart.items.map(item => `• ${item.name} x${item.quantity} — ₹${item.price * item.quantity}`),
      '',
      `Subtotal / Total: ₹${cart.subtotal}`,
      `Order type: ${fulfillment}`,
      `Name: ${name.trim()}`,
      `Phone: ${phone.trim()}`,
      ...(fulfillment === 'Delivery' ? [`Address: ${deliveryAddress.trim()}`] : []),
      ...(fulfillment === 'Delivery' ? [`Landmark: ${landmark.trim()}`, `Payment preference: ${paymentMethod === 'cash_on_delivery' ? 'Cash on delivery' : 'UPI on delivery'}`, 'Delivery distance and charge to be confirmed by the restaurant.'] : []),
      ...(notes.trim() ? [`Notes: ${notes.trim()}`] : []),
      '',
      'Please confirm availability and final order details. This message does not confirm the order.',
    ]
    window.open(`https://wa.me/${whatsappPlaceholder}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer')
  }

  const submitOrder = async () => {
    if (!validateOrderDetails(true)) return
    if (!onlineOrdering) {
      setError('Supabase online ordering is not configured yet.')
      return
    }

    setSubmitting(true)
    try {
      const order = await createOrder({
        requestId,
        customerName: name.trim(),
        customerPhone: phone,
        notes: notes.trim(),
        fulfillment,
        deliveryAddress: fulfillment === 'Delivery' ? deliveryAddress.trim() : null,
        deliveryLandmark: fulfillment === 'Delivery' ? landmark.trim() : null,
        customerLatitude: fulfillment === 'Delivery' ? customerLocation?.latitude ?? null : null,
        customerLongitude: fulfillment === 'Delivery' ? customerLocation?.longitude ?? null : null,
        paymentMethod: fulfillment === 'Delivery' ? paymentMethod : null,
        expectedSubtotal: cart.subtotal,
        items: cart.items.map(item => ({ id: item.id, quantity: item.quantity })),
      })
      const distanceText = order.distanceKm === null ? '' : ` Distance: ${order.distanceKm.toFixed(2)} km.`
      setConfirmation(
        `Order #${order.orderNumber} submitted. Food: ₹${order.subtotal}.` +
        (fulfillment === 'Delivery'
          ? ` Delivery: ₹${order.deliveryCharge}. Total: ₹${order.total}.${distanceText}`
          : ` Total: ₹${order.total}.`)
      )
      cart.clearCart()
      setNotes('')
      setDeliveryAddress('')
      setLandmark('')
      setCustomerLocation(null)
      setLocationStatus('idle')
      setRequestId(crypto.randomUUID())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The order could not be submitted. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      {open && <button className="drawer-backdrop" onClick={onClose} aria-label="Close cart" />}
      <aside className={open ? 'cart-drawer open' : 'cart-drawer'} aria-label="Shopping cart">
        <div className="cart-header"><div><p>My Order</p><span>{cart.count} item{cart.count === 1 ? '' : 's'}</span></div><button onClick={onClose} aria-label="Close cart"><X /></button></div>
        <div className="cart-content">
          {cart.items.length === 0 ? (
            confirmation
              ? <div className="cart-empty order-confirmation" role="status"><ShoppingBag size={42} /><h3>Thank you!</h3><p>{confirmation}</p><p>The restaurant will confirm availability and order details.</p></div>
              : <div className="cart-empty"><ShoppingBag size={42} /><h3>Your cart is empty</h3><p>Add something delicious to begin.</p></div>
          ) : (
            <>
              <div className="cart-items">
                {cart.items.map((item: CartItem) => (
                  <div className="cart-item" key={item.id}>
                    <img src={item.image} alt="" />
                    <div className="cart-item-info"><h4>{item.name}</h4><strong>{item.isAvailable === false ? 'Unavailable' : `₹${item.price * item.quantity}`}</strong>
                      <div className="quantity">
                        <button onClick={() => cart.decreaseItem(item.id)} aria-label={`Decrease ${item.name}`} disabled={item.isAvailable === false}><Minus size={14} /></button>
                        <span>{item.quantity}</span>
                        <button onClick={() => cart.addItem(item)} aria-label={`Increase ${item.name}`} disabled={item.isAvailable === false}><Plus size={14} /></button>
                      </div>
                    </div>
                    <button className="remove" onClick={() => cart.removeItem(item.id)} aria-label={`Remove ${item.name}`}><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
              <div className="cart-extras">
                {(['extra-cheese', 'extra-egg'] as const).map(id => {
                  const extra = catalog.find(item => item.id === id)
                  const label = id === 'extra-cheese' ? 'Extra Cheese' : 'Extra Egg'
                  return (
                    <button key={id} disabled={!extra} onClick={() => { if (extra) cart.addItem(extra) }}>
                      + {label}{extra ? ` · ₹${extra.price}` : ' · unavailable'}
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
        {cart.items.length > 0 && (
          <form id="cart-checkout" className="checkout" onSubmit={e => { e.preventDefault(); onlineOrdering ? void submitOrder() : sendOrderOnWhatsApp() }}>
            <div className="total-row"><span>Food subtotal</span><strong>₹{cart.subtotal}</strong></div>
            {fulfillment === 'Delivery' && (
              <div className="total-row">
                <span>Delivery charge</span>
                <strong>{onlineOrdering ? 'Calculated securely on submit' : 'Confirm on WhatsApp'}</strong>
              </div>
            )}
            <div className="total-row final">
              <span>{fulfillment === 'Delivery' ? 'Total after delivery' : 'Total'}</span>
              <strong>{fulfillment === 'Delivery' ? 'Shown after server check' : `₹${cart.subtotal}`}</strong>
            </div>
            {eligibleOffer && (
              <p className="eligible-offer">Highest eligible offer: {eligibleOffer.detail}</p>
            )}
            <div className="form-grid">
              <label>Name<input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required /></label>
              <label>Phone<input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone number" type="tel" required /></label>
            </div>
            <label className="notes-label">Notes for the kitchen<textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional · up to 500 characters" maxLength={500} rows={2} /></label>
            <fieldset><legend>Order type</legend><label><input type="radio" name="fulfillment" checked={fulfillment === 'Takeaway'} onChange={() => setFulfillment('Takeaway')} /> Pickup</label><label><input type="radio" name="fulfillment" checked={fulfillment === 'Delivery'} onChange={() => setFulfillment('Delivery')} /> Delivery</label></fieldset>
            {fulfillment === 'Delivery' && onlineOrdering && deliverySettings && (
              <p className="checkout-note">
                Delivery within {deliverySettings.max_delivery_km} km: ₹{deliverySettings.first_tier_charge} up to {deliverySettings.first_tier_max_km} km, then ₹{deliverySettings.second_tier_charge}. Free delivery on food totals of ₹{deliverySettings.free_delivery_min_food_total} or more; minimum food total ₹{deliverySettings.minimum_food_total}.
              </p>
            )}
            {deliverySettingsError && fulfillment === 'Delivery' && <p className="form-error" role="alert">{deliverySettingsError} WhatsApp ordering is still available.</p>}
            {fulfillment === 'Delivery' && (
              <>
                <label className="address-label">Full delivery address<textarea value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} placeholder="House/flat, street, area, city and PIN code" maxLength={500} rows={2} required /></label>
                <label className="address-label">Nearby landmark<input value={landmark} onChange={e => setLandmark(e.target.value)} placeholder="A nearby shop, building or junction" maxLength={150} required /></label>
                <fieldset className="payment-options">
                  <legend>Payment on delivery</legend>
                  <label><input type="radio" name="payment-method" checked={paymentMethod === 'cash_on_delivery'} onChange={() => setPaymentMethod('cash_on_delivery')} /> Cash</label>
                  <label><input type="radio" name="payment-method" checked={paymentMethod === 'upi_on_delivery'} onChange={() => setPaymentMethod('upi_on_delivery')} /> UPI</label>
                </fieldset>
                {onlineOrdering && (
                  <div className="location-request">
                    <button type="button" className="location-button" onClick={requestDeliveryLocation} disabled={locationStatus === 'requesting'}>
                      <MapPin size={16} />
                      {locationStatus === 'requesting' ? 'Getting location…' : locationStatus === 'ready' ? 'Refresh my location' : 'Share my location'}
                    </button>
                    <p role="status">
                      {locationStatus === 'ready'
                        ? 'Location captured. The server will check distance and delivery charge.'
                        : locationStatus === 'denied' || locationStatus === 'unavailable'
                          ? 'Location is unavailable; place this delivery request through WhatsApp instead.'
                          : 'Allow browser location access to place an online delivery order.'}
                    </p>
                  </div>
                )}
              </>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="checkout-actions">
              <button type="button" className="clear-cart" onClick={cart.clearCart}>Clear cart</button>
              <button
                type="submit"
                className={onlineOrdering ? 'place-order' : 'whatsapp-order'}
                disabled={submitting || cart.unavailableCount > 0 || (onlineOrdering && (
                  !menuReady ||
                  (fulfillment === 'Delivery' && (locationStatus !== 'ready' || !deliverySettings))
                ))}
              >
                {submitting ? 'Submitting...' : onlineOrdering ? `Place ${fulfillment === 'Delivery' ? 'delivery' : 'pickup'} order online` : 'Order on WhatsApp'}
              </button>
            </div>
            {onlineOrdering && (
              <button
                type="button"
                className="whatsapp-order whatsapp-alternative"
                onClick={sendOrderOnWhatsApp}
                disabled={submitting || cart.unavailableCount > 0 || !menuReady}
              >
                Continue on WhatsApp instead
              </button>
            )}
          </form>
        )}
      </aside>
    </>
  )
}

function Footer() {
  return (
    <footer>
      <div className="container footer-grid">
        <div><Brand light /><h3>About UrbanSpice.co</h3><p>A neighbourhood food destination in Jeedimetla, Hyderabad, offering delicious rolls, momos, sandwiches and more.</p><a className="footer-instagram" href={instagramUrl} target="_blank" rel="noopener noreferrer"><Camera size={18} /> Instagram</a></div>
        <div><h3>Quick Links</h3><a href="#home">Home</a><a href="#about">About Us</a><a href="#menu">Menu</a><a href="#gallery">Gallery</a><a href="#contact">Contact Us</a><Link to="/qr-code">QR Code</Link></div>
        <div><h3>Food Categories</h3><a href="#menu">Veg Rollz</a><a href="#menu">Non Veg Rollz</a><a href="#menu">Veg Momo</a><a href="#menu">Non Veg Momo</a><a href="#menu">Veg Sandwich</a><a href="#menu">Non Veg Sandwich</a><a href="#menu">French Fries</a><a href="#menu">Potato Twisters</a></div>
        <div><h3>Contact Information</h3><p><strong>UrbanSpice.co</strong><br />{address}</p><a href={mapUrl} target="_blank" rel="noopener noreferrer">Open in Google Maps</a><a href={instagramUrl} target="_blank" rel="noopener noreferrer">@urbanspice.co</a><a href={phoneUrl}>Phone: {phoneNumber}</a><a href={`https://wa.me/${whatsappPlaceholder}`} target="_blank" rel="noopener noreferrer">WhatsApp: {phoneNumber}</a></div>
      </div>
      <section className="developer-credits">
        <div className="container developer-inner">
          <div className="developer-copy"><p className="section-kicker">Website Designed &amp; Developed By</p><h3>RAJESH ATHELLI</h3><strong>Website Designer &amp; Full Stack Developer</strong><p>Website designed and developed by Rajesh Athelli, a Website Designer and Full Stack Developer, with a focus on creating modern, responsive and user-friendly web experiences.</p></div>
          <div className="developer-links" aria-label="Developer profiles">
            <a href="mailto:athellirajesh321@gmail.com" aria-label="Email Rajesh Athelli"><Mail size={21} /></a>
            <a href="https://www.linkedin.com/in/rajesh-athelli-78a542321/" target="_blank" rel="noopener noreferrer" aria-label="Rajesh Athelli on LinkedIn"><CircleUserRound size={21} /></a>
            <a href="https://github.com/RajeshAthelli2005" target="_blank" rel="noopener noreferrer" aria-label="Rajesh Athelli on GitHub"><GitBranch size={21} /></a>
            <a href="https://rajeshathelli2005.github.io/rajesh-athelli-portfolio/" target="_blank" rel="noopener noreferrer" aria-label="Rajesh Athelli portfolio"><Globe size={21} /></a>
          </div>
        </div>
      </section>
      <div className="container footer-bottom"><span>© 2026 UrbanSpice.co. All Rights Reserved.</span><span>Designed &amp; Developed with ❤️ by <a href="https://rajeshathelli2005.github.io/rajesh-athelli-portfolio/" target="_blank" rel="noopener noreferrer">RAJESH ATHELLI</a>.</span></div>
    </footer>
  )
}

function HomePage() {
  const cart = useCart()
  const menu = useMenu()
  const [cartOpen, setCartOpen] = useState(false)
  const onlineOrdering = isSupabaseConfigured

  useEffect(() => {
    if (onlineOrdering && menu.status === 'ready') cart.syncCatalog(menu.items)
  }, [cart.syncCatalog, menu.items, menu.status, onlineOrdering])

  return (
    <>
      <Navbar cartCount={cart.count} onCart={() => setCartOpen(true)} />
      <main>
        <Hero onlineOrdering={onlineOrdering} onCart={() => setCartOpen(true)} />
        <About />
        <MenuSection items={menu.items} status={menu.status} error={menu.error} onAdd={item => { cart.addItem(item); setCartOpen(true) }} />
        <Specials />
        <GrandOpeningOffers />
        <Gallery />
        <InstagramSection />
        <Reviews />
        <Contact />
      </main>
      <Footer />
      <a className="floating-whatsapp" href={`https://wa.me/${whatsappPlaceholder}?text=${encodeURIComponent('Hello UrbanSpice.co, I would like to know more about your menu and place an order.')}`} target="_blank" rel="noopener noreferrer" aria-label="Message UrbanSpice.co on WhatsApp">
        <Phone size={21} /><span>Order</span>
      </a>
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        catalog={menu.items}
        onlineOrdering={onlineOrdering}
        menuReady={menu.status === 'ready'}
      />
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/qr-code" element={<QRCodePage />} />
      <Route path="/staff" element={<StaffPage />} />
    </Routes>
  )
}
