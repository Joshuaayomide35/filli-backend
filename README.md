# Franziskafilli Backend

Real backend for the Filli AI Business Assistant.
Connects WhatsApp (Baileys), Supabase, and OpenAI.

---

## ── STEP 1: Supabase Setup (5 min) ──

1. Go to **https://supabase.com** → Sign up free
2. Create a new project (name it `franziskafilli`)
3. Go to **SQL Editor** → paste contents of `supabase_schema.sql` → Run
4. Go to **Project Settings → API**
5. Copy:
   - `Project URL` → this is your `SUPABASE_URL`
   - `service_role` key → this is your `SUPABASE_SERVICE_KEY`

---

## ── STEP 2: Local Setup ──

```bash
# 1. Install dependencies
npm install

# 2. Copy env file and fill in your values
cp .env.example .env
```

Edit `.env`:
```
OPENAI_API_KEY=sk-proj-your-key-here
SUPABASE_URL=https://xxxxxx.supabase.co
SUPABASE_SERVICE_KEY=eyxxxxxxxxxxxxxxx
PORT=3001
FRONTEND_URL=http://localhost:5173
```

```bash
# 3. Run locally
npm run dev
```

You should see:
```
🚀 Filli Backend running on port 3001
💬 WhatsApp: http://localhost:3001/api/whatsapp/status
```

---

## ── STEP 3: Scan WhatsApp QR ──

1. Open **http://localhost:3001/api/whatsapp/qr** in your browser
2. You'll see a base64 QR image string — or open the Frontend and click WhatsApp → Scan QR
3. On Franziska's phone: **WhatsApp → ⋮ Menu → Linked Devices → Link a Device**
4. Scan the QR code
5. Status changes to `connected` ✅
6. All her incoming messages now flow into Supabase automatically

---

## ── STEP 4: Deploy to Render (free) ──

1. Push this folder to a GitHub repo
2. Go to **https://render.com** → New Web Service
3. Connect your GitHub repo
4. Settings:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment**: Node
5. Add all environment variables from `.env`
6. Deploy → you get a URL like `https://filli-backend.onrender.com`
7. Update `FRONTEND_URL` in Render to your Netlify frontend URL

---

## ── STEP 5: Connect Frontend to Backend ──

In your React frontend, set the API base URL:
```js
const API = "https://filli-backend.onrender.com"; // or http://localhost:3001
```

Then API calls work like:
```js
// Check WhatsApp status
fetch(`${API}/api/whatsapp/status`)

// Send a chat message
fetch(`${API}/api/chat`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    message: "Who messaged me today?",
    history: [],
    conversationId: null,
  })
})
```

---

## ── API ENDPOINTS ──

### WhatsApp
| Method | Endpoint | What it does |
|---|---|---|
| GET | `/api/whatsapp/status` | Connection status + phone number |
| GET | `/api/whatsapp/qr` | Get QR code as base64 |
| GET | `/api/whatsapp/qr-stream` | SSE stream for live QR updates |
| GET | `/api/whatsapp/messages` | Get recent messages |
| GET | `/api/whatsapp/today` | Get today's messages only |
| GET | `/api/whatsapp/search?q=müller` | Search messages by keyword |
| GET | `/api/whatsapp/summary?days=1` | AI summary of messages |

### Chat (AI)
| Method | Endpoint | What it does |
|---|---|---|
| POST | `/api/chat` | Send message, get AI reply with real WA context |
| GET | `/api/chat/history` | List all conversations |
| GET | `/api/chat/history/:id` | Get a specific conversation |

### POST /api/chat — Request Body
```json
{
  "message": "Who messaged me on WhatsApp today?",
  "conversationId": null,
  "history": []
}
```

---

## ── IMPORTANT NOTES ──

- **WhatsApp session** is saved in `wa_sessions/` folder. Do NOT delete it or you'll need to scan QR again.
- On Render free tier, the server sleeps after 15 min of inactivity. Use a free uptime monitor like UptimeRobot to ping `/health` every 10 min.
- Baileys works with personal WhatsApp numbers — no business account needed.
- WhatsApp can detect automation. Keep message reading, not sending, for reliability.
