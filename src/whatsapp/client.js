const { default: makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion, makeCacheableSignalKeyStore } = require("@whiskeysockets/baileys");
const { Boom } = require("@hapi/boom");
const QRCode = require("qrcode");
const pino = require("pino");
const path = require("path");
const { saveMessage, upsertSession } = require("../db/supabase");
const { summarizeMessage } = require("../ai");

const SESSION_DIR = path.join(process.cwd(), "wa_sessions", process.env.WA_SESSION_NAME || "filli_session");
const USER_ID = process.env.WA_USER_ID || "franziska";

const logger = pino({ level: "silent" });

const state = {
  qrBase64: null,
  status: "disconnected",
  phone: null,
  sock: null,
};

let qrListeners = [];

function notifyQRListeners() {
  qrListeners.forEach(res => {
    try { res.write(`data: ${JSON.stringify({ qr: state.qrBase64, status: state.status })}\n\n`); } catch (_) {}
  });
}

async function startWhatsApp() {
  console.log("[WA] Starting WhatsApp client...");

  const { state: authState, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger,
    auth: {
      creds: authState.creds,
      keys: makeCacheableSignalKeyStore(authState.keys, logger),
    },
    printQRInTerminal: false,
    browser: ["Filli Business Assistant", "Chrome", "1.0.0"],
    syncFullHistory: false,
    getMessage: async () => undefined,
  });

  state.sock = sock;

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log("[WA] QR code received — waiting for scan");
      state.status = "qr_pending";
      state.qrBase64 = await QRCode.toDataURL(qr);
      await upsertSession({ userId: USER_ID, status: "qr_pending" });
      notifyQRListeners();
    }

    if (connection === "close") {
      const reason = new Boom(lastDisconnect?.error)?.output?.statusCode;
      state.status = "disconnected";
      state.qrBase64 = null;
      await upsertSession({ userId: USER_ID, status: "disconnected" });

      const shouldReconnect = reason !== DisconnectReason.loggedOut;
      console.log(`[WA] Connection closed. Reason: ${reason}. Reconnecting: ${shouldReconnect}`);

      if (shouldReconnect) {
        setTimeout(startWhatsApp, 5000);
      } else {
        console.log("[WA] Logged out — delete wa_sessions folder to reconnect");
      }
    }

    if (connection === "open") {
      const phone = sock.user?.id?.split(":")[0] || null;
      state.status = "connected";
      state.qrBase64 = null;
      state.phone = phone;
      await upsertSession({ userId: USER_ID, status: "connected", phone });
      console.log(`[WA] ✅ Connected! Phone: ${phone}`);
      notifyQRListeners();
    }
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      if (msg.key.fromMe) continue;
      if (!msg.message) continue;

      const contactId = msg.key.remoteJid;
      if (contactId?.endsWith("@g.us")) continue;

      const content =
        msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        msg.message?.imageMessage?.caption ||
        "[Media message]";

      const contactName = msg.pushName || contactId?.replace("@s.whatsapp.net", "");

      console.log(`[WA] 📨 New message from ${contactName}: ${content.slice(0, 60)}`);

      try {
        const summary = await summarizeMessage(content, contactName);
        await saveMessage({ userId: USER_ID, contactId, contactName, content, summary, direction: "inbound" });
        console.log(`[WA] ✅ Saved. Summary: ${summary}`);
      } catch (err) {
        console.error("[WA] Failed to save message:", err.message);
      }
    }
  });
}

function getState() { return state; }

function addQRListener(res) {
  qrListeners.push(res);
  res.on("close", () => {
    qrListeners = qrListeners.filter(r => r !== res);
  });
}

module.exports = { startWhatsApp, getState, addQRListener };