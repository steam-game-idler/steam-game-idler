import PayPalButton from '@/app/(marketing)/pro/_components/PayPalButton'
import StripeButton from '@/app/(marketing)/pro/_components/StripeButton'

interface PaymentButtonsProps {
  tier: 'casual' | 'gamer'
  stripeUrl: string
}

export default function PaymentButtons({ tier, stripeUrl }: PaymentButtonsProps) {
  const buttonClass =
    'flex-1 flex items-center justify-center gap-2 py-3 rounded-full font-extrabold text-[15px] cursor-pointer transition duration-150 hover:scale-[1.02]'

  return (
    <div className='flex flex-row gap-2.5'>
      <StripeButton
        tier={tier}
        url={stripeUrl}
        className={`${buttonClass} bg-white text-[#1b1330] hover:bg-white/90`}
      />
      <PayPalButton
        tier={tier}
        className={`${buttonClass} bg-white/15 text-white hover:bg-white/25`}
      />
    </div>
  )
}
