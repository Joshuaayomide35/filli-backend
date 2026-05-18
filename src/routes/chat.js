const express = require("express");
const router = express.Router();
const { chat, buildWAContext } = require("../ai");
const {
  getRecentMessages, getTodayMessages, searchMessages,
  saveConversation, getConversations, getConversation, updateConversation,
} = require("../db/supabase");

const USER_ID = process.env.WA_USER_ID || "franziska";

/* ── POST /api/chat ───────────────────────────
   Main chat endpoint. Pulls real WA context,
   sends to AI, returns response.               */
router.post("/", async (req, res) => {
  try {
    const { message, conversationId, history = [] } = req.body;
    if (!message) return res.status(400).json({ error: "message is required" });

    // Intelligently fetch relevant context
    let waContext = null;
    const lowerMsg = message.toLowerCase();

    const wantsToday = lowerMsg.includes("today") || lowerMsg.includes("heute");
    const wantsSearch = lowerMsg.match(/about|from|with|müller|thomas|sarah|client|supplier/i);

    if (wantsToday) {
      const msgs = await getTodayMessages({ userId: USER_ID });
      waContext = buildWAContext(msgs);
    } else if (wantsSearch) {
      const keyword = message.match(/[\w\u00C0-\u024F]{4,}/g)?.join(" ") || "";
      const msgs = await getRecentMessages({ userId: USER_ID, limit: 80 });
      waContext = buildWAContext(msgs);
    } else {
      const msgs = await getRecentMessages({ userId: USER_ID, limit: 40 });
      waContext = buildWAContext(msgs);
    }

    // Call AI
    const aiReply = await chat({ userMessage: message, conversationHistory: history, waContext });

    // Save / update conversation in DB
    const newHistory = [
      ...history,
      { role: "user", text: message, time: Date.now() },
      { role: "assistant", text: aiReply, time: Date.now() },
    ];

    let convId = conversationId;
    if (!conversationId) {
      // New conversation — create it
      const title = message.slice(0, 60);
      const conv = await saveConversation({ userId: USER_ID, title, messages: newHistory });
      convId = conv.id;
    } else {
      await updateConversation(conversationId, newHistory, null);
    }

    res.json({
      success: true,
      reply: aiReply,
      conversationId: convId,
    });
  } catch (err) {
    console.error("[Chat] Error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/chat/history ────────────────── */
router.get("/history", async (req, res) => {
  try {
    const conversations = await getConversations(USER_ID);
    res.json({ success: true, conversations });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ── GET /api/chat/history/:id ─────────────── */
router.get("/history/:id", async (req, res) => {
  try {
    const conv = await getConversation(req.params.id);
    res.json({ success: true, conversation: conv });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
