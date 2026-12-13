CREATE TABLE IF NOT EXISTS whatsapp_auth_state (
  key VARCHAR(255) PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatically switch legacy empty-URL gateway rows to Built-in WhatsApp Web + 09:00 AM
UPDATE whatsapp_settings
SET provider = 'BUILTIN_WA',
    send_time = '09:00:00'
WHERE provider = 'GATEWAY_WEBHOOK' AND (api_url IS NULL OR api_url = '');
