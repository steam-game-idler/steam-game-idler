import {
  SiAmericanexpress,
  SiApplepay,
  SiGooglepay,
  SiMastercard,
  SiPaypal,
  SiVisa,
} from 'react-icons/si'

// Mirrors the website's /pro page row (docs/app/(marketing)/pro/_components/PaymentMethods.tsx),
// so keep the two lists the same. The cards and wallets are all paid through the Stripe button,
// and Apple Pay and Google Pay only show in Stripe's checkout while enabled in its dashboard.
// Brand names, so not translated.
const METHODS = [
  { name: 'Visa', icon: SiVisa, size: 30 },
  { name: 'Mastercard', icon: SiMastercard, size: 20 },
  { name: 'American Express', icon: SiAmericanexpress, size: 18 },
  { name: 'Apple Pay', icon: SiApplepay, size: 32 },
  { name: 'Google Pay', icon: SiGooglepay, size: 32 },
  { name: 'PayPal', icon: SiPaypal, size: 16 },
]

export function PaymentMethods() {
  return (
    <ul
      aria-label='Accepted payment methods'
      className='mt-8 flex flex-wrap items-center justify-center gap-2'
    >
      {METHODS.map(({ name, icon: Icon, size }) => (
        <li
          key={name}
          className='flex h-8 w-12 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/60'
          title={name}
        >
          <Icon aria-hidden size={size} />
          <span className='sr-only'>{name}</span>
        </li>
      ))}
    </ul>
  )
}
