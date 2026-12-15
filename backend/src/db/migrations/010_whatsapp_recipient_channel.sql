ALTER TABLE whatsapp_recipients
  ADD COLUMN IF NOT EXISTS channel VARCHAR(30) NOT NULL DEFAULT 'reports';

CREATE INDEX IF NOT EXISTS idx_whatsapp_recipients_channel
  ON whatsapp_recipients(channel, is_active);

