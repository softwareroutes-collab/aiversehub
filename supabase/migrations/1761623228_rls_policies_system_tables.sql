-- Migration: rls_policies_system_tables
-- Created at: 1761623228

-- OpenRouter settings policies
CREATE POLICY "Service role manage openrouter" ON openrouter_settings
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- Model configurations policies
CREATE POLICY "Service role manage models" ON model_configurations
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- Affiliate stats policies
CREATE POLICY "Service role manage affiliate stats" ON affiliate_stats
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- API usage logs policies
CREATE POLICY "Service role manage api logs" ON api_usage_logs
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- Scraping logs policies
CREATE POLICY "Service role manage scraping logs" ON scraping_logs
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));;