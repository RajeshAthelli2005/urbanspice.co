export type OpeningOffer = {
  minimumBill: number
  title: string
  detail: string
  accent: string
}

export const grandOpeningPromotion = {
  enabled: true,
  dateLabel: 'Sunday, 20 December 2026',
  title: 'Grand Opening Specials',
  stackOffers: false,
  terms: 'Offers are subject to restaurant terms and availability. Not valid with other offers unless stated by the restaurant.',
  offers: [
    {
      minimumBill: 200,
      title: 'Spend ₹200',
      detail: 'Get Appy Fizz 100 ml FREE',
      accent: 'Appy Fizz',
    },
    {
      minimumBill: 300,
      title: 'Spend ₹300',
      detail: 'Get Coke 200 ml FREE',
      accent: 'Coke',
    },
    {
      minimumBill: 500,
      title: 'Spend ₹500',
      detail: 'Get French Fries and Fizz FREE',
      accent: 'Best Deal',
    },
  ] satisfies OpeningOffer[],
}
