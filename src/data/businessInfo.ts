const existingAddress = 'A-45, Survey Number 192, 193, HAL Raghavendra Colony, Jeedimetla Village, Quthbullapur, Hyderabad, Telangana – 500067, India'
const existingMapUrl = 'https://maps.app.goo.gl/E3YRXHv4wpx4JZVo6?g_st=aw'
const existingInstagramUrl = 'https://www.instagram.com/urbanspice.co/'

function configuredValue(value: string | undefined, fallback = ''): string {
  return value?.trim() || fallback
}

const phoneNumber = configuredValue(import.meta.env.VITE_RESTAURANT_PHONE as string | undefined, '9652858649')
const phoneDigits = phoneNumber.replace(/\D/g, '')
const internationalPhone = phoneNumber.trim().startsWith('+')
  ? `+${phoneDigits}`
  : `+${phoneDigits.startsWith('91') && phoneDigits.length > 10 ? phoneDigits : `91${phoneDigits}`}`
const phoneHref = phoneDigits
  ? `tel:${internationalPhone}`
  : ''

export const MAIN_WEBSITE_URL = 'https://rajeshathelli2005.github.io/urbanspice.co/'

export const businessInfo = {
  address: configuredValue(import.meta.env.VITE_RESTAURANT_ADDRESS as string | undefined, existingAddress),
  email: configuredValue(import.meta.env.VITE_RESTAURANT_EMAIL as string | undefined),
  facebookUrl: configuredValue(import.meta.env.VITE_FACEBOOK_URL as string | undefined),
  instagramUrl: configuredValue(import.meta.env.VITE_INSTAGRAM_URL as string | undefined, existingInstagramUrl),
  mapUrl: configuredValue(import.meta.env.VITE_RESTAURANT_MAP_URL as string | undefined, existingMapUrl),
  openingHours: configuredValue(import.meta.env.VITE_RESTAURANT_OPENING_HOURS as string | undefined),
  phoneHref,
  phoneNumber,
  whatsappNumber: configuredValue(import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined, '919652858649'),
  youtubeUrl: configuredValue(import.meta.env.VITE_YOUTUBE_URL as string | undefined),
}

export const businessSocialLinks = [
  { label: 'Instagram', url: businessInfo.instagramUrl },
  { label: 'Facebook', url: businessInfo.facebookUrl },
  { label: 'YouTube', url: businessInfo.youtubeUrl },
].filter(link => link.url)
