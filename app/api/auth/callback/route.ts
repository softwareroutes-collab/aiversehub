import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    const supabase = createRouteHandlerClient({ cookies })
    const { data } = await supabase.auth.exchangeCodeForSession(code)
    
    // Create user profile for OAuth users if they don't have one
    if (data.user) {
      const { data: existingProfile } = await supabase
        .from('user_profiles')
        .select('id')
        .eq('id', data.user.id)
        .single()
      
      if (!existingProfile) {
        await supabase
          .from('user_profiles')
          .insert({
            id: data.user.id,
            role: 'user',
            subscription_tier: 'free',
          })
      }
    }
  }

  // Redirect to dashboard after successful OAuth sign in
  return NextResponse.redirect(`${requestUrl.origin}/dashboard`)
}
