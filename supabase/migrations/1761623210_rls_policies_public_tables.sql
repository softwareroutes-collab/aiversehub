-- Migration: rls_policies_public_tables
-- Created at: 1761623210

-- Categories policies (public read)
CREATE POLICY "Public read categories" ON categories
  FOR SELECT USING (true);

CREATE POLICY "Service role manage categories" ON categories
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- Tools policies (public read approved, edge function manage)
CREATE POLICY "Public read approved tools" ON tools
  FOR SELECT USING (status = 'approved');

CREATE POLICY "Service role manage tools" ON tools
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));

-- Tutorials policies (public read free)
CREATE POLICY "Public read tutorials" ON tutorials
  FOR SELECT USING (true);

CREATE POLICY "Service role manage tutorials" ON tutorials
  FOR ALL USING (auth.role() IN ('anon', 'service_role'));;