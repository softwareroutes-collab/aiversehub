#!/bin/bash

# Supabase project configuration
PROJECT_ID="kxcfdfsdpribtjlyupmf"
ACCESS_TOKEN="sbp_oauth_9d1468dd18ed304fa7d11d621c297085e9b61d4e"

echo "🔧 Configuring Supabase Authentication..."

# Disable email confirmation requirement
echo "📧 Disabling email confirmation..."
curl -X PATCH "https://api.supabase.com/v1/projects/${PROJECT_ID}/config/auth" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "MAILER_AUTOCONFIRM": true,
    "ENABLE_SIGNUP": true
  }'

echo -e "\n✅ Email confirmation disabled - users can now sign up without email verification"

echo -e "\n📝 Next steps for OAuth setup:"
echo "1. Go to: https://supabase.com/dashboard/project/${PROJECT_ID}/auth/providers"
echo "2. Enable Google OAuth:"
echo "   - Get credentials from: https://console.cloud.google.com/apis/credentials"
echo "   - Add authorized redirect URI: https://${PROJECT_ID}.supabase.co/auth/v1/callback"
echo "3. Enable GitHub OAuth:"
echo "   - Get credentials from: https://github.com/settings/developers"
echo "   - Add authorization callback URL: https://${PROJECT_ID}.supabase.co/auth/v1/callback"

