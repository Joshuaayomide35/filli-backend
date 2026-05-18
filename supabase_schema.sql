-- ═══════════════════════════════════════════
--  FRANZISKAFILLI — SUPABASE SCHEMA
--  Run this in Supabase → SQL Editor
-- ═══════════════════════════════════════════

-- 1. WhatsApp messages received
CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id       TEXT NOT NULL DEFAULT 'franziska',
  contact_id    TEXT NOT NULL,          -- e.g. "49170123456@s.whatsapp.net"
  contact_name  TEXT,                   -- display name
  content       TEXT NOT NULL,          -- raw message text
  summary       TEXT,                   -- AI summary
  direction     TEXT DEFAULT 'inbound', -- 'inbound' | 'outbound'
  received_at   TIMESTAMPTZ DEFAULT NOW(),
  is_read       BOOLEAN DEFAULT FALSE,
  metadata      JSONB DEFAULT '{}'
);

-- 2. AI chat conversations (what Franziska asks Filli)
CREATE TABLE IF NOT EXISTS ai_conversations (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     TEXT NOT NULL DEFAULT 'franziska',
  title       TEXT,
  messages    JSONB DEFAULT '[]',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Contact profiles (auto-built from messages)
CREATE TABLE IF NOT EXISTS contacts (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id       TEXT NOT NULL DEFAULT 'franziska',
  contact_id    TEXT NOT NULL,
  display_name  TEXT,
  last_seen     TIMESTAMPTZ,
  message_count INTEGER DEFAULT 0,
  UNIQUE(user_id, contact_id)
);

-- 4. WhatsApp session state (keeps QR / connection alive)
CREATE TABLE IF NOT EXISTS wa_sessions (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     TEXT NOT NULL UNIQUE,
  status      TEXT DEFAULT 'disconnected', -- 'connected' | 'qr_pending' | 'disconnected'
  phone       TEXT,
  connected_at TIMESTAMPTZ,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Indexes ──────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_wa_msg_user     ON whatsapp_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_wa_msg_contact  ON whatsapp_messages(contact_id);
CREATE INDEX IF NOT EXISTS idx_wa_msg_received ON whatsapp_messages(received_at DESC);
CREATE INDEX IF NOT EXISTS idx_contacts_user   ON contacts(user_id);

-- ── RLS: disable for now (enable when you add real auth) ──
ALTER TABLE whatsapp_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations  DISABLE ROW LEVEL SECURITY;
ALTER TABLE contacts          DISABLE ROW LEVEL SECURITY;
ALTER TABLE wa_sessions       DISABLE ROW LEVEL SECURITY;
