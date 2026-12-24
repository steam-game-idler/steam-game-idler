import {
  SiAmericanexpress,
  SiApplepay,
  SiGooglepay,
  SiMastercard,
  SiPaypal,
  SiVisa,
} from 'react-icons/si'

// The cards and wallets are all paid through the Stripe button, which doesn't say so itself.
// Apple Pay and Google Pay only show in Stripe's checkout while enabled in the Stripe dashboard.
const METHODS = [
  { name: 'Visa', icon: SiVisa, size: 30 },
  { name: 'Mastercard', icon: SiMastercard, size: 20 },
  { name: 'American Express', icon: SiAmericanexpress, size: 18 },
  { name: 'Apple Pay', icon: SiApplepay, size: 32 },
  { name: 'Google Pay', icon: SiGooglepay, size: 32 },
  { name: 'PayPal', icon: SiPaypal, size: 16 },
]

export default function PaymentMethods() {
  return (
    <ul
      aria-label='Accepted payment methods'
      className='flex flex-wrap items-center justify-center gap-2 mt-8'
    >
      {METHODS.map(({ name, icon: Icon, size }) => (
        <li
          key={name}
          title={name}
          className='flex items-center justify-center w-12 h-8 rounded-md border border-white/10 bg-white/5 text-white/60'
        >
          <Icon size={size} aria-hidden />
          <span className='sr-only'>{name}</span>
        </li>
      ))}
    </ul>
  )
}
