# Testing Guide

## Admin Login Testing

### 1. Access Admin Login
- URL: `http://localhost:3000/admin/login`
- Email: `joseph4vkb@gmail.com`
- Password: `admin123`

### 2. First Login Flow
1. Login with credentials above
2. You will be redirected to `/admin/change-password`
3. Enter:
   - Current Password: `admin123`
   - New Password: `your-new-password` (min 8 chars, mix of upper/lower/numbers)
   - Confirm: `your-new-password`
4. After successful change, you'll be redirected to `/admin`

### 3. Admin Features to Test
- ✅ Admin Dashboard (`/admin`)
- ✅ AI Tool Discovery (`/admin/discovery`)
  - Select a category
  - Click "Run Discovery"
  - Select tools and import them
- ✅ Tool Management (`/admin/tools`)
- ✅ Password Change (`/admin/change-password`)
- ✅ Logout functionality

### 4. Cron Jobs
- 2 cron jobs are configured:
  1. `scrape-tools_invoke` - Runs at 2 AM daily
  2. `auto-discover-tools_invoke` - Runs at 2 AM daily

Check cron jobs:
```bash
SELECT * FROM cron.job;
```

### 5. Edge Functions Deployed
1. `discover-ai-tools` - Manual tool discovery
   - URL: `https://kxcfdfsdpribtjlyupmf.supabase.co/functions/v1/discover-ai-tools`
   
2. `auto-discover-tools` - Automated cron discovery
   - URL: `https://kxcfdfsdpribtjlyupmf.supabase.co/functions/v1/auto-discover-tools`

### 6. Test Discovery Function Manually
```bash
curl -X POST https://kxcfdfsdpribtjlyupmf.supabase.co/functions/v1/discover-ai-tools \
  -H "Content-Type: application/json" \
  -d '{"category_slug": "text-generation"}'
```

## Regular User Testing
- Signup: `http://localhost:3000/signup`
- Login: `http://localhost:3000/login`
- Browse tools by category
- No pricing page should be visible

## Database Verification
Check admin user exists:
```sql
SELECT * FROM admin_auth WHERE email = 'joseph4vkb@gmail.com';
```

Check pending tools (imported from discovery):
```sql
SELECT name, status, source FROM tools WHERE status = 'pending';
```
