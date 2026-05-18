const OpenAI = require("openai");

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are Filli, the AI business assistant for Franziska's company Franziskafilli.
You help her manage WhatsApp messages, emails, clients, and daily business operations.
You have access to her real WhatsApp messages (provided as context below).
Be concise, professional, and friendly. Understand German and English.
When analyzing messages, group by contact, identify urgency, and highlight what needs action.
Format responses clearly with bullet points and emojis where helpful.
Never say you are ChatGPT, Claude, or any other AI — you are Filli.`;

/* ── Chat with context ─────────────────────── */
async function chat({ userMessage, conversationHistory = [], waContext = null }) {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT + (waContext ? `\n\n── REAL WHATSAPP DATA ──\n${waContext}` : "") },
    ...conversationHistory.slice(-10).map(m => ({ role: m.role, content: m.text || m.content })),
    { role: "user", content: userMessage },
  ];

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages,
    max_tokens: 1000,
    temperature: 0.7,
  });

  return response.choices[0].message.content;
}

/* ── Summarize a WhatsApp message ──────────── */
async function summarizeMessage(content, contactName) {
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{
      role: "user",
      content: `Summarize this WhatsApp message from "${contactName}" in 1 short sentence (max 20 words). Focus on what action is needed if any.\n\nMessage: "${content}"`
    }],
    max_tokens: 60,
  });
  return response.choices[0].message.content.trim();
}

/* ── Build context string from recent messages ── */
function buildWAContext(messages) {
  if (!messages || messages.length === 0) return null;
  const lines = messages.map(m => {
    const d = new Date(m.received_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    const dir = m.direction === "outbound" ? "You →" : `${m.contact_name || m.contact_id} →`;
    return `[${d}] ${dir} "${m.content}"`;
  });
  return lines.join("\n");
}

module.exports = { chat, summarizeMessage, buildWAContext };
