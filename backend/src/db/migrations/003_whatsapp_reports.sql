CREATE TABLE IF NOT EXISTS whatsapp_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  provider VARCHAR(30) NOT NULL DEFAULT 'GATEWAY_WEBHOOK',
  api_url VARCHAR(512),
  phone_number_id VARCHAR(128),
  api_token TEXT,
  send_time TIME NOT NULL DEFAULT '09:00:00',
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  last_sent_date DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_recipients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  label VARCHAR(150) NOT NULL,
  recipient_type VARCHAR(20) NOT NULL DEFAULT 'USER',
  target_id VARCHAR(150) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_delivery_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_date DATE NOT NULL,
  recipient_id UUID REFERENCES whatsapp_recipients(id) ON DELETE SET NULL,
  target_id VARCHAR(150) NOT NULL,
  recipient_type VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL,
  provider_response TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

