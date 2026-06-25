import Link from 'next/link'
import { LANDING_DISPLAY_FONT, LANDING_BODY_FONT } from '@/features/marketing/components/landing/constants'
import { LandingProductMockup } from '@/features/marketing/components/landing/LandingProductMockup'

export function MarketingHero() {
  return (
    <section id="hero" className="relative overflow-x-hidden pt-[128px] md:pt-[180px]">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-44 bg-gradient-to-b from-black/60 to-transparent" />

      <div className="relative z-10 mx-auto max-w-[1400px] min-w-0 px-5 md:px-8">
        {/* Kicker */}
        <p
          className={`${LANDING_BODY_FONT} mx-auto max-w-[18rem] text-center text-[11px] font-semibold uppercase tracking-[0.22em] text-[rgb(212,165,116)] sm:max-w-none sm:text-[12px] sm:tracking-[0.3em]`}
        >
          Prayer-centered operating system
        </p>

        {/* Headline — mixed serif/sans */}
        <h1 className="mx-auto mt-7 max-w-[900px] text-center text-[38px] leading-[1.05] tracking-tight min-[390px]:text-[42px] sm:text-[56px] lg:text-[72px]">
          <span className={`${LANDING_BODY_FONT} font-semibold text-white/95`}>
            The{' '}
          </span>
          <span
            className={`${LANDING_DISPLAY_FONT} italic font-medium text-[rgb(212,165,116)]`}
          >
            light
          </span>
          <span className={`${LANDING_BODY_FONT} font-semibold text-white/95`}>
            {' '}
            that anchors your week around{' '}
          </span>
          <span
            className={`${LANDING_DISPLAY_FONT} italic font-medium text-[rgb(172,212,182)]`}
          >
            salah
          </span>
          <span className={`${LANDING_BODY_FONT} font-semibold text-white/95`}>
            .
          </span>
        </h1>

        {/* Subtitle */}
        <p
          className={`${LANDING_BODY_FONT} mx-auto mt-7 max-w-[640px] text-center text-[15px] leading-7 text-white/70 sm:text-[17px] sm:leading-8`}
        >
          Five daily prayers become the backbone for managing faith, tasks,
          fitness, and family — no streaks, no guilt, no public feeds. Just a
          private system built around the rhythm you already keep.
        </p>

        {/* CTAs */}
        <div
          className={`${LANDING_BODY_FONT} mt-9 flex w-full flex-col items-stretch justify-center gap-3 min-[390px]:flex-row min-[390px]:items-center`}
        >
          <Link
            href="/signup"
            className="btn-landing-primary inline-flex justify-center rounded-full px-7 py-3.5 text-[15px]"
          >
            Start your setup
          </Link>
          <a
            href="#preview"
            className="btn-landing-ghost inline-flex justify-center rounded-full px-7 py-3.5 text-[15px]"
          >
            See the dashboard
          </a>
        </div>

        {/* Product mockup */}
        <div className="mt-12 min-w-0 md:mt-24">
          <LandingProductMockup className="w-full" />
        </div>
      </div>
    </section>
  )
}
