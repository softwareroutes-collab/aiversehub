-- Migration: create_super_admin_user
-- Created at: 1761632191

-- Create admin_auth table for separate admin authentication
CREATE TABLE IF NOT EXISTS admin_auth (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  is_super_admin BOOLEAN DEFAULT false,
  must_change_password BOOLEAN DEFAULT true,
  last_login TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE admin_auth ENABLE ROW LEVEL SECURITY;

-- Create policy for admin_auth (only super admins can read)
CREATE POLICY "Only super admins can access admin_auth"
  ON admin_auth
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_auth
      WHERE email = auth.jwt()->>'email'
      AND is_super_admin = true
    )
  );

-- Insert super admin user (password will be hashed by the app)
INSERT INTO admin_auth (email, password_hash, is_super_admin, must_change_password)
VALUES (
  'joseph4vkb@gmail.com',
  crypt('admin123', gen_salt('bf')),
  true,
  true
)
ON CONFLICT (email) DO NOTHING;

-- Create function to verify admin password
CREATE OR REPLACE FUNCTION verify_admin_password(p_email TEXT, p_password TEXT)
RETURNS TABLE (
  id UUID,
  email TEXT,
  is_super_admin BOOLEAN,
  must_change_password BOOLEAN,
  last_login TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.email,
    a.is_super_admin,
    a.must_change_password,
    a.last_login
  FROM admin_auth a
  WHERE a.email = p_email
  AND a.password_hash = crypt(p_password, a.password_hash);
  
  -- Update last login
  UPDATE admin_auth
  SET last_login = now()
  WHERE admin_auth.email = p_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to change admin password
CREATE OR REPLACE FUNCTION change_admin_password(
  p_admin_id UUID,
  p_old_password TEXT,
  p_new_password TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  v_current_hash TEXT;
BEGIN
  -- Verify old password
  SELECT password_hash INTO v_current_hash
  FROM admin_auth
  WHERE id = p_admin_id
  AND password_hash = crypt(p_old_password, password_hash);
  
  IF v_current_hash IS NULL THEN
    RETURN false;
  END IF;
  
  -- Update to new password
  UPDATE admin_auth
  SET 
    password_hash = crypt(p_new_password, gen_salt('bf')),
    must_change_password = false,
    updated_at = now()
  WHERE id = p_admin_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create table for admin sessions
CREATE TABLE IF NOT EXISTS admin_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES admin_auth(id) ON DELETE CASCADE,
  session_token TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on admin_sessions
ALTER TABLE admin_sessions ENABLE ROW LEVEL SECURITY;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_admin_sessions_token ON admin_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires ON admin_sessions(expires_at);

-- Create function to create admin session
CREATE OR REPLACE FUNCTION create_admin_session(p_admin_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_session_token TEXT;
BEGIN
  v_session_token := encode(gen_random_bytes(32), 'base64');
  
  INSERT INTO admin_sessions (admin_id, session_token, expires_at)
  VALUES (
    p_admin_id,
    v_session_token,
    now() + interval '24 hours'
  );
  
  RETURN v_session_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to verify admin session
CREATE OR REPLACE FUNCTION verify_admin_session(p_session_token TEXT)
RETURNS TABLE (
  admin_id UUID,
  email TEXT,
  is_super_admin BOOLEAN,
  must_change_password BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.email,
    a.is_super_admin,
    a.must_change_password
  FROM admin_sessions s
  JOIN admin_auth a ON s.admin_id = a.id
  WHERE s.session_token = p_session_token
  AND s.expires_at > now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;;