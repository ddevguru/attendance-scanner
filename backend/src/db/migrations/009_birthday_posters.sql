CREATE TABLE IF NOT EXISTS birthday_posters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  approved_user_id UUID REFERENCES approved_registrations(id) ON DELETE CASCADE,
  recipient_name VARCHAR(150) NOT NULL,
  recipient_phone VARCHAR(30) NOT NULL,
  area_city_name VARCHAR(150),
  birth_date DATE NOT NULL,
  template_id VARCHAR(40) NOT NULL DEFAULT 'golden_celebration',
  club_name VARCHAR(150) NOT NULL DEFAULT 'DEVPUR CRICKET CLUB',
  wish_title VARCHAR(150) NOT NULL DEFAULT 'HAPPY BIRTHDAY!',
  wish_message TEXT NOT NULL,
  photo_url TEXT,
  poster_image_base64 TEXT,
  style_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  auto_send BOOLEAN NOT NULL DEFAULT TRUE,
  send_to_groups BOOLEAN NOT NULL DEFAULT TRUE,
  last_sent_year INTEGER,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_birthday_posters_date ON birthday_posters(birth_date);

