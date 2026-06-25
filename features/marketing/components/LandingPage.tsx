import { LANDING_BODY_FONT } from '@/features/marketing/components/landing/constants'
import { LandingSmoothScroll } from '@/features/marketing/components/landing/LandingSmoothScroll'
import { MarketingNavbar } from '@/features/marketing/components/landing/MarketingNavbar'
import { MarketingBackground } from '@/features/marketing/components/landing/MarketingBackground'
import { MarketingHero } from '@/features/marketing/components/landing/MarketingHero'
import { PillarsGrid } from '@/features/marketing/components/landing/PillarsGrid'
import { DashboardPreview } from '@/features/marketing/components/landing/DashboardPreview'
import { HowItWorks } from '@/features/marketing/components/landing/HowItWorks'
import { PrivacyAccountability } from '@/features/marketing/components/landing/PrivacyAccountability'
import { ClosingCTA } from '@/features/marketing/components/landing/ClosingCTA'
import { MarketingFooter } from '@/features/marketing/components/landing/MarketingFooter'

export function LandingPage() {
  return (
    <main className={`${LANDING_BODY_FONT} overflow-x-hidden`}>
      <LandingSmoothScroll />
      <MarketingNavbar />

      {/* ── Dark hero zone ── */}
      <div className="relative overflow-hidden">
        <MarketingBackground />
        <div className="relative z-10">
          <MarketingHero />
          <PillarsGrid />
        </div>
        {/* Fade into lighter sections */}
        <div className="relative z-10 h-24 bg-gradient-to-b from-transparent to-[#FAF7F2]" />
      </div>

      {/* ── Light middle sections ── */}
      <DashboardPreview />
      <HowItWorks />
      <PrivacyAccountability />

      {/* ── Dark closing zone ── */}
      <ClosingCTA />
      <MarketingFooter />
    </main>
  )
}
