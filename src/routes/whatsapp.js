const express = require("express");
const router = express.Router();
const { getState, addQRListener } = require("../whatsapp/client");
const { getRecentMessages, getTodayMessages, getContactHistory, searchMessages, getSession } = require("../db/supabase");
const { buildWAContext, chat } = require("../ai");

const USER_ID = process.env.WA_USER_ID || "franziska";

router.get("/status", async (req, res) => {
  const live = getState();
  const db = await getSession(USER_ID).catch(() => null);
  res.json({ status: live.status, phone: live.phone || db?.phone, qrReady: live.status === "qr_pending", connectedAt: db?.connected_at });
});

router.get("/qr", (req, res) => {
  const { qrBase64, status } = getState();
  if (status === "connected") return res.send(`<html><body style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;background:#f0fdf4"><div style="font-size:64px">✅</div><h2 style="color:#16a34a">WhatsApp Connected!</h2><p style="color:#555">Filli is now reading messages.</p></body></html>`);
  if (!qrBase64) return res.send(`<html><body style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:sans-serif"><div style="font-size:48px">⏳</div><h2>Generating QR...</h2><p style="color:#888">Refreshing in 3s</p><meta http-equiv="refresh" content="3"></body></html>`);
  res.send(`<html><body style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif;padding:40px"><div style="font-size:48px">📱</div><h2 style="color:#1a1a2e">Scan with Franziska's WhatsApp</h2><p style="color:#666;text-align:center">WhatsApp → <strong>⋮ Menu</strong> → <strong>Linked Devices</strong> → <strong>Link a Device</strong></p><img src="${qrBase64}" style="width:280px;height:280px;border:3px solid #ddd;border-radius:16px;padding:8px"/><p style="color:#aaa;font-size:13px;margin-top:16px">Refreshes every 5 seconds</p><meta http-equiv="refresh" content="5"></body></html>`);
});

router.get("/qr-data", (req, res) => {
  const { qrBase64, status } = getState();
  res.json({ status, qr: qrBase64 || null });
});

router.get("/qr-stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
  const { qrBase64, status } = getState();
  res.write(`data: ${JSON.stringify({ qr: qrBase64, status })}\n\n`);
  addQRListener(res);
});

router.get("/messages", async (req, res) => {
  try {
    const { limit = 50, contact } = req.query;
    const messages = contact ? await getContactHistory({ userId: USER_ID, contactId: contact }) : await getRecentMessages({ userId: USER_ID, limit: parseInt(limit) });
    res.json({ success: true, count: messages.length, messages });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get("/today", async (req, res) => {
  try {
    const messages = await getTodayMessages({ userId: USER_ID });
    res.json({ success: true, count: messages.length, messages });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get("/search", async (req, res) => {
  try {
    const { q, days = 14 } = req.query;
    if (!q) return res.status(400).json({ error: "q is required" });
    const messages = await searchMessages({ userId: USER_ID, keyword: q, days: parseInt(days) });
    res.json({ success: true, count: messages.length, messages });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get("/summary", async (req, res) => {
  try {
    const { days = 1 } = req.query;
    const messages = days == 1 ? await getTodayMessages({ userId: USER_ID }) : await getRecentMessages({ userId: USER_ID, limit: 100 });
    const context = buildWAContext(messages);
    const reply = await chat({ userMessage: days == 1 ? "Give me a clear overview of my WhatsApp messages today. Who messaged me, what did they say, what needs attention?" : `Summarize my WhatsApp activity over the last ${days} days. Group by contact, note urgency.`, waContext: context });
    res.json({ success: true, summary: reply, messageCount: messages.length });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

module.exports = router;