const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

/* ── Messages ─────────────────────────────── */
async function saveMessage({ userId, contactId, contactName, content, summary, direction = "inbound" }) {
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .insert({ user_id: userId, contact_id: contactId, contact_name: contactName, content, summary, direction })
    .select()
    .single();
  if (error) throw error;

  // Upsert contact record
  await supabase.from("contacts").upsert({
    user_id: userId,
    contact_id: contactId,
    display_name: contactName,
    last_seen: new Date().toISOString(),
    message_count: supabase.rpc("increment", { x: 1 }),
  }, { onConflict: "user_id,contact_id" });

  return data;
}

async function getRecentMessages({ userId, limit = 50, contactId = null }) {
  let query = supabase
    .from("whatsapp_messages")
    .select("*")
    .eq("user_id", userId)
    .order("received_at", { ascending: false })
    .limit(limit);

  if (contactId) query = query.eq("contact_id", contactId);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function searchMessages({ userId, keyword, days = 14 }) {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("*")
    .eq("user_id", userId)
    .gte("received_at", since)
    .ilike("content", `%${keyword}%`)
    .order("received_at", { ascending: false });
  if (error) throw error;
  return data;
}

async function getContactHistory({ userId, contactId, days = 14 }) {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("*")
    .eq("user_id", userId)
    .eq("contact_id", contactId)
    .gte("received_at", since)
    .order("received_at", { ascending: true });
  if (error) throw error;
  return data;
}

async function getTodayMessages({ userId }) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("*")
    .eq("user_id", userId)
    .gte("received_at", start.toISOString())
    .order("received_at", { ascending: false });
  if (error) throw error;
  return data;
}

/* ── Session ─────────────────────────────── */
async function upsertSession({ userId, status, phone = null }) {
  const { error } = await supabase.from("wa_sessions").upsert(
    { user_id: userId, status, phone, updated_at: new Date().toISOString(), ...(status === "connected" ? { connected_at: new Date().toISOString() } : {}) },
    { onConflict: "user_id" }
  );
  if (error) console.error("upsertSession error:", error);
}

async function getSession(userId) {
  const { data } = await supabase.from("wa_sessions").select("*").eq("user_id", userId).single();
  return data;
}

/* ── AI Conversations ────────────────────── */
async function saveConversation({ userId, title, messages }) {
  const { data, error } = await supabase
    .from("ai_conversations")
    .insert({ user_id: userId, title, messages })
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function getConversations(userId) {
  const { data, error } = await supabase
    .from("ai_conversations")
    .select("id, title, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return data;
}

async function getConversation(id) {
  const { data, error } = await supabase
    .from("ai_conversations")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

async function updateConversation(id, messages, title) {
  const { error } = await supabase
    .from("ai_conversations")
    .update({ messages, title, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

module.exports = {
  supabase,
  saveMessage, getRecentMessages, searchMessages, getContactHistory, getTodayMessages,
  upsertSession, getSession,
  saveConversation, getConversations, getConversation, updateConversation,
};
