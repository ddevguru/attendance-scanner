CREATE TABLE IF NOT EXISTS approved_registrations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name VARCHAR(150) NOT NULL,
  area_city_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  phone_normalized VARCHAR(20) NOT NULL UNIQUE,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_registered BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_approved_registrations_phone ON approved_registrations(phone_normalized);

