import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  ArrowDown, ArrowUpRight, Camera, Clock3, Download, Mail,
  MapPin, Phone, Printer, UtensilsCrossed,
} from 'lucide-react'
import QRCode from 'qrcode'
import { businessInfo, businessSocialLinks, MAIN_WEBSITE_URL } from '../data/businessInfo'

type PrintFormat = 'poster' | 'stand' | null

const qrPageUrl = `${MAIN_WEBSITE_URL}qr-code`

export default function QRCodePage() {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [generationAttempt, setGenerationAttempt] = useState(0)
  const [printFormat, setPrintFormat] = useState<PrintFormat>(null)
  const whatsappDigits = businessInfo.whatsappNumber.replace(/\D/g, '')
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent('Hello UrbanSpice.co, I would like to explore your menu.')}`
    : ''

  useEffect(() => {
    const previousTitle = document.title
    const metadata = [
      { selector: 'meta[name="description"]', attribute: 'content', value: 'Scan the UrbanSpice QR code to explore our menu, find directions, and contact the restaurant.' },
      { selector: 'meta[property="og:title"]', attribute: 'content', value: 'UrbanSpice.co | Scan to Explore Our Menu' },
      { selector: 'meta[property="og:description"]', attribute: 'content', value: 'Your food journey starts here. Explore the UrbanSpice menu, location, and contact details.' },
      { selector: 'meta[property="og:url"]', attribute: 'content', value: qrPageUrl },
      { selector: 'link[rel="canonical"]', attribute: 'href', value: qrPageUrl },
    ]
    const previousMetadata = metadata.map(({ selector, attribute }) => {
      const element = document.querySelector(selector)
      return { element, attribute, value: element?.getAttribute(attribute) ?? null }
    })

    document.title = 'UrbanSpice.co | Scan to Explore Our Menu'
    metadata.forEach(({ selector, attribute, value }) => {
      document.querySelector(selector)?.setAttribute(attribute, value)
    })

    return () => {
      document.title = previousTitle
      previousMetadata.forEach(({ element, attribute, value }) => {
        if (!element) return
        if (value === null) {
          element.removeAttribute(attribute)
        } else {
          element.setAttribute(attribute, value)
        }
      })
    }
  }, [])

  useEffect(() => {
    const resetPrintFormat = () => setPrintFormat(null)
    window.addEventListener('afterprint', resetPrintFormat)
    return () => window.removeEventListener('afterprint', resetPrintFormat)
  }, [])

  useEffect(() => {
    let active = true

    QRCode.toDataURL(MAIN_WEBSITE_URL, {
      errorCorrectionLevel: 'H',
      margin: 4,
      width: 1600,
      color: {
        dark: '#11110f',
        light: '#ffffff',
      },
    }).then(dataUrl => {
      if (active) {
        setQrCodeDataUrl(dataUrl)
        setError(null)
      }
    }).catch(generationError => {
      console.error('Unable to generate the UrbanSpice QR code.', generationError)
      if (active) {
        setError('The QR code could not be generated. Check your connection and try again.')
      }
    })

    return () => {
      active = false
    }
  }, [generationAttempt])

  const printPage = (format: Exclude<PrintFormat, null>) => {
    flushSync(() => setPrintFormat(format))
    window.print()
  }

  const downloadQrCode = () => {
    setError(null)

    if (!qrCodeDataUrl) {
      setError('The QR image is not ready yet. Please try again in a moment.')
      return
    }

    const downloadLink = document.createElement('a')
    let downloadUrl: string | null = null

    try {
      const separator = qrCodeDataUrl.indexOf(',')
      if (separator < 0) {
        throw new Error('The generated QR image has an invalid data URL.')
      }

      const imageData = window.atob(qrCodeDataUrl.slice(separator + 1))
      const imageBytes = new Uint8Array(imageData.length)
      for (let index = 0; index < imageData.length; index += 1) {
        imageBytes[index] = imageData.charCodeAt(index)
      }

      const imageBlob = new Blob([imageBytes], { type: 'image/png' })
      if (imageBlob.size === 0) {
        throw new Error('The generated QR image is empty.')
      }

      downloadUrl = URL.createObjectURL(imageBlob)
      downloadLink.href = downloadUrl
      downloadLink.download = 'urbanspice-menu-qr.png'
      document.body.append(downloadLink)
      downloadLink.click()
    } catch (downloadError) {
      console.error('Unable to download the UrbanSpice QR code.', downloadError)
      setError('The QR code could not be downloaded. Please try again.')
    } finally {
      downloadLink.remove()
      if (downloadUrl) {
        const urlToRevoke = downloadUrl
        window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 1000)
      }
    }
  }

  return (
    <div className={`qr-page${printFormat ? ` qr-print-${printFormat}` : ''}`}>
      <div className="qr-page-inner">
        <header className="qr-header">
          <a className="qr-brand" href={MAIN_WEBSITE_URL} aria-label="UrbanSpice.co homepage">
            <span className="qr-brand-mark" aria-hidden="true"><UtensilsCrossed size={19} /></span>
            <span className="qr-brand-text">Urban<span>Spice</span><b>.co</b></span>
          </a>
          <a className="qr-home-link" href={MAIN_WEBSITE_URL}>
            Visit homepage <ArrowUpRight size={17} />
          </a>
        </header>

        <main className="qr-main">
          <section className="qr-story" aria-labelledby="qr-page-title">
            <div className="qr-copy">
              <p className="qr-kicker"><span /> Jeedimetla · Hyderabad</p>
              <h1 id="qr-page-title">Your Food Journey <em>Starts Here</em></h1>
              <p className="qr-description">
                Discover flavour-packed fast food, from crispy momos and rolls to sandwiches, fries and more.
              </p>
              <div className="qr-hero-actions">
                <a className="qr-action qr-action-primary" href={`${MAIN_WEBSITE_URL}#menu`}>
                  Explore Our Menu <ArrowDown size={18} />
                </a>
                <a className="qr-action qr-action-outline" href="#contact">Contact Us</a>
                {whatsappUrl ? (
                  <a className="qr-action qr-action-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <Phone size={17} /> WhatsApp
                  </a>
                ) : (
                  <button className="qr-action qr-action-whatsapp" type="button" disabled title="Configure VITE_WHATSAPP_NUMBER to enable WhatsApp">
                    <Phone size={17} /> WhatsApp unavailable
                  </button>
                )}
              </div>
            </div>
            <figure className="qr-food-photo">
              <img
                src="https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1000&q=80"
                alt="Representative restaurant food photography"
                fetchPriority="high"
              />
              <figcaption><Camera size={17} /> Fresh taste. Bold flavours.</figcaption>
            </figure>
          </section>

          <section className="qr-card" aria-labelledby="qr-menu-title">
            <div className="qr-card-heading">
              <p className="qr-card-kicker">A little taste of UrbanSpice</p>
              <h2 id="qr-menu-title">Scan to Explore Our Menu</h2>
              <p>Open your camera and point it at the code.</p>
            </div>
            <div className="qr-image-frame">
              {qrCodeDataUrl ? (
                <img src={qrCodeDataUrl} alt={`QR code linking to the UrbanSpice homepage: ${MAIN_WEBSITE_URL}`} />
              ) : error ? (
                <div className="qr-state" role="status">QR code unavailable</div>
              ) : (
                <div className="qr-state" role="status">Preparing your QR code…</div>
              )}
            </div>
            <button className="qr-download-button" type="button" onClick={downloadQrCode} disabled={!qrCodeDataUrl}>
              <Download size={19} /> Download QR Code
            </button>
            <p className="qr-image-details">Print-ready PNG · 1600 × 1600 px</p>
            {error && (
              <div className="qr-error" role="alert">
                <p>{error}</p>
                <button type="button" onClick={() => {
                  setQrCodeDataUrl(null)
                  setError(null)
                  setGenerationAttempt(attempt => attempt + 1)
                }}>
                  Try again
                </button>
              </div>
            )}
            <div className="qr-print-tools" aria-label="Print-ready QR layouts">
              <span><Printer size={16} /> Print-ready layouts</span>
              <button type="button" onClick={() => printPage('poster')}>A4 poster</button>
              <button type="button" onClick={() => printPage('stand')}>A6 table stand</button>
            </div>
          </section>
        </main>

        <section className="qr-contact" id="contact" aria-labelledby="qr-contact-title">
          <div className="qr-contact-heading">
            <p className="qr-kicker"><span /> Come hungry</p>
            <h2 id="qr-contact-title">Find your way to UrbanSpice</h2>
          </div>
          <div className="qr-details-grid">
            <article className="qr-detail-card qr-location-card">
              <MapPin size={21} aria-hidden="true" />
              <div>
                <h3>Visit us</h3>
                <p>{businessInfo.address || 'Address not provided yet. Set VITE_RESTAURANT_ADDRESS.'}</p>
                {businessInfo.mapUrl && (
                  <a href={businessInfo.mapUrl} target="_blank" rel="noopener noreferrer">
                    Get directions <ArrowUpRight size={15} />
                  </a>
                )}
              </div>
            </article>
            <article className="qr-detail-card">
              <Clock3 size={21} aria-hidden="true" />
              <div>
                <h3>Opening hours</h3>
                <p>{businessInfo.openingHours || 'Hours not provided yet. Set VITE_RESTAURANT_OPENING_HOURS.'}</p>
              </div>
            </article>
            <article className="qr-detail-card">
              <Phone size={21} aria-hidden="true" />
              <div>
                <h3>Contact</h3>
                {businessInfo.phoneNumber ? (
                  <a href={businessInfo.phoneHref}>{businessInfo.phoneNumber}</a>
                ) : (
                  <p>Phone not provided yet. Set VITE_RESTAURANT_PHONE.</p>
                )}
                {businessInfo.email ? (
                  <a href={`mailto:${businessInfo.email}`}><Mail size={15} /> {businessInfo.email}</a>
                ) : (
                  <p className="qr-placeholder">Email not provided yet. Set VITE_RESTAURANT_EMAIL.</p>
                )}
              </div>
            </article>
          </div>
          {businessSocialLinks.length > 0 && (
            <nav className="qr-socials" aria-label="UrbanSpice social media">
              <span>Follow along</span>
              {businessSocialLinks.map(({ label, url }) => (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer">{label} <ArrowUpRight size={14} /></a>
              ))}
            </nav>
          )}
        </section>

        <footer className="qr-footer">
          <p className="qr-scan-instruction">Scan. <span>Explore.</span> Enjoy!</p>
          <p>UrbanSpice.co <span aria-hidden="true">·</span> Jeedimetla, Hyderabad</p>
        </footer>
      </div>
    </div>
  )
}
