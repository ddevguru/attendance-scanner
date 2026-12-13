CREATE TABLE IF NOT EXISTS match_banners (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_name VARCHAR(150) NOT NULL DEFAULT 'DEVPUR CRICKET CLUB',
  match_title VARCHAR(150) NOT NULL DEFAULT 'PRACTICE MATCH 01',
  team_a_name VARCHAR(100) NOT NULL DEFAULT 'Team A',
  team_b_name VARCHAR(100) NOT NULL DEFAULT 'Team B',
  match_date VARCHAR(80) NOT NULL,
  play_time VARCHAR(80) NOT NULL,
  report_by VARCHAR(80) NOT NULL,
  venue VARCHAR(150) NOT NULL,
  format VARCHAR(100) NOT NULL,
  dress_code VARCHAR(120) NOT NULL,
  footer_left VARCHAR(150) DEFAULT 'www.cricclubs.com',
  footer_right VARCHAR(150) DEFAULT '@devpurcricketclub',
  team_a_players JSONB NOT NULL DEFAULT '[]'::jsonb,
  team_b_players JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

