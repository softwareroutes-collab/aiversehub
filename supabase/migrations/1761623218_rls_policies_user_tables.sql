-- Migration: rls_policies_user_tables
-- Created at: 1761623218

-- User profiles policies
CREATE POLICY "Users manage own profile" ON user_profiles
  FOR ALL USING (auth.uid() = id);

CREATE POLICY "Service role manage profiles" ON user_profiles
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- Favorites policies
CREATE POLICY "Users manage own favorites" ON favorites
  FOR ALL USING (auth.uid() = user_id);

-- Tool comparisons policies
CREATE POLICY "Users manage own comparisons" ON tool_comparisons
  FOR ALL USING (auth.uid() = user_id);

-- API keys policies
CREATE POLICY "Users manage own api keys" ON api_keys
  FOR ALL USING (auth.uid() = user_id);;