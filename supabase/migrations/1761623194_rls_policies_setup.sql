-- Migration: rls_policies_setup
-- Created at: 1761623194

-- Enable RLS on all tables
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tutorials ENABLE ROW LEVEL SECURITY;
ALTER TABLE openrouter_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE affiliate_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE scraping_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE tool_comparisons ENABLE ROW LEVEL SECURITY;

-- Categories policies (public read, admin write)
CREATE POLICY "Public read categories" ON categories
  FOR SELECT USING (true);

CREATE POLICY "Admin manage categories" ON categories
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Tools policies
CREATE POLICY "Public read approved tools" ON tools
  FOR SELECT USING (status = 'approved' OR auth.role() IN ('anon', 'service_role'));

CREATE POLICY "Admin manage tools" ON tools
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Edge function insert tools" ON tools
  FOR INSERT WITH CHECK (auth.role() IN ('anon', 'service_role'));

CREATE POLICY "Edge function update tools" ON tools
  FOR UPDATE USING (auth.role() IN ('anon', 'service_role'));

-- User profiles policies
CREATE POLICY "Users read own profile" ON user_profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users update own profile" ON user_profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Insert own profile" ON user_profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Admin read all profiles" ON user_profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Tutorials policies
CREATE POLICY "Public read free tutorials" ON tutorials
  FOR SELECT USING (NOT is_premium OR auth.uid() IS NOT NULL);

CREATE POLICY "Premium users read premium tutorials" ON tutorials
  FOR SELECT USING (
    is_premium AND EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND subscription_tier = 'premium'
    )
  );

CREATE POLICY "Admin manage tutorials" ON tutorials
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- OpenRouter settings policies (admin only)
CREATE POLICY "Admin manage openrouter settings" ON openrouter_settings
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Edge function read openrouter settings" ON openrouter_settings
  FOR SELECT USING (auth.role() IN ('anon', 'service_role'));

-- Model configurations policies (admin only)
CREATE POLICY "Admin manage model configs" ON model_configurations
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Edge function read model configs" ON model_configurations
  FOR SELECT USING (auth.role() IN ('anon', 'service_role'));

-- Favorites policies
CREATE POLICY "Users read own favorites" ON favorites
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users insert own favorites" ON favorites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own favorites" ON favorites
  FOR DELETE USING (auth.uid() = user_id);

-- Affiliate stats policies
CREATE POLICY "Admin read affiliate stats" ON affiliate_stats
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Edge function manage affiliate stats" ON affiliate_stats
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- API usage logs policies
CREATE POLICY "Admin read api logs" ON api_usage_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Edge function insert api logs" ON api_usage_logs
  FOR INSERT WITH CHECK (auth.role() IN ('anon', 'service_role'));

-- Scraping logs policies
CREATE POLICY "Admin read scraping logs" ON scraping_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Edge function manage scraping logs" ON scraping_logs
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- API keys policies
CREATE POLICY "Users read own api keys" ON api_keys
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users insert own api keys" ON api_keys
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own api keys" ON api_keys
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Admin read all api keys" ON api_keys
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Tool comparisons policies
CREATE POLICY "Users read own comparisons" ON tool_comparisons
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users insert own comparisons" ON tool_comparisons
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own comparisons" ON tool_comparisons
  FOR DELETE USING (auth.uid() = user_id);;