require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { startWhatsApp } = require("./whatsapp/client");

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────
app.use(cors({
  origin: [
    process.env.FRONTEND_URL || "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:5173",
    /\.onrender\.com$/, // allow Render preview URLs
    /\.netlify\.app$/,  // allow Netlify previews
  ],
  credentials: true,
}));
app.use(express.json({ limit: "5mb" }));

// ── Routes ────────────────────────────────────
app.use("/api/whatsapp", require("./routes/whatsapp"));
app.use("/api/chat",     require("./routes/chat"));

// ── Health check ─────────────────────────────
app.get("/", (req, res) => res.json({
  service: "Franziskafilli Backend",
  version: "1.0.0",
  status: "running",
  timestamp: new Date().toISOString(),
}));

app.get("/health", (req, res) => res.json({ status: "ok" }));

// ── Start server ──────────────────────────────
app.listen(PORT, async () => {
  console.log(`\n🚀 Filli Backend running on port ${PORT}`);
  console.log(`📡 Health: http://localhost:${PORT}/health`);
  console.log(`💬 WhatsApp: http://localhost:${PORT}/api/whatsapp/status\n`);

  // Start WhatsApp connection
  try {
    await startWhatsApp();
  } catch (err) {
    console.error("[Server] WhatsApp startup error:", err.message);
  }
});

// ── Graceful shutdown ─────────────────────────
process.on("SIGTERM", () => { console.log("SIGTERM received — shutting down"); process.exit(0); });
process.on("SIGINT",  () => { console.log("SIGINT received — shutting down");  process.exit(0); });
