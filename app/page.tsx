import { redirect } from 'next/navigation'
import { LandingPage } from '@/features/marketing/components/LandingPage'
import { createSupabaseServerClient } from '@/infrastructure/supabase/server'

export default async function RootPage() {
  const supabase = await createSupabaseServerClient()

  if (!supabase) {
    return <LandingPage />
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return <LandingPage />
  }

  if (!user.email_confirmed_at) {
    redirect('/verify-email')
  }

  const { data, error } = await supabase
    .from('user_state')
    .select('state')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error) {
    redirect('/faith')
  }

  const onboardingComplete = Boolean((data?.state as { settings?: { onboardingComplete?: boolean } } | null)?.settings?.onboardingComplete)

  redirect(onboardingComplete ? '/faith' : '/onboarding')
}
