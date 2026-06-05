<div align="center">

# 👻 PHANTOM
### Telegram AI Presence — Replies Like a Real Human, Not a Bot

[![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)](https://electronjs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Claude](https://img.shields.io/badge/Claude-Anthropic-D97757?logo=anthropic&logoColor=white)](https://anthropic.com)
[![GramJS](https://img.shields.io/badge/GramJS-Telegram-2CA5E0?logo=telegram&logoColor=white)](https://gram.js.org)
[![Tailwind](https://img.shields.io/badge/Tailwind-3.x-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Platform](https://img.shields.io/badge/Platform-Windows-0078D4?logo=windows&logoColor=white)](https://microsoft.com/windows)

> **PHANTOM is not a bot.** It is an AI that reads conversation context, understands the group's topic and mood, and replies the way a real human member would — casually, naturally, at the right moment.

[✨ Key Concept](#-key-concept) · [🖥️ Screenshots](#️-screenshots) · [⚙️ Features](#️-features) · [🚀 Getting Started](#-getting-started) · [🔧 Configuration](#-configuration)

</div>

---

## ✨ Key Concept

> **"Bạn là một người thật đang tham gia nhóm Telegram, không phải chatbot."**
> *"You are a real person participating in a Telegram group, not a chatbot."*

This is the core prompt philosophy behind PHANTOM. Every response is generated with a single goal: to be **indistinguishable from a real person typing in the group**.

### What makes it human-like, not bot-like?

| Bot behavior | PHANTOM behavior |
|---|---|
| Replies to every single message instantly | Configurable reply probability (e.g., 30%, 70%, 100%) |
| Generic, formatted AI responses | Short, casual, context-aware replies in the group's style |
| No memory of past conversation | Reads up to **50 previous messages** before replying |
| Same tone everywhere | Per-group custom persona and topic |
| Obvious "I am an AI" language | Strictly avoids phrases like "As an AI…", "Certainly!", bullet lists |
| Instant replies | Natural delay of 900ms–2300ms before typing |
| Ignores emoji-only messages | Handles stickers, emoji-only messages gracefully |
| Replies in formal language | Replies in Vietnamese by default, matches user's language |

---

## 🖥️ Screenshots

### Groups — Manage 160+ Telegram Groups Simultaneously
![Groups Dashboard](screenshots/groups.png)

### Users — Monitor & Reply to Private Conversations
![Users Dashboard](screenshots/users.png)

### Per-Group Config — Custom Persona & Prompt
![Prompt Configuration](screenshots/config-prompt.png)

### Behavior Mode — Random Reply & Context Depth
![Mode Configuration](screenshots/config-mode.png)

### Event Bot — Auto-Post Polls & Questions
![Event Configuration](screenshots/config-event.png)

---

## ⚙️ Features

### 🧠 AI Conversation Engine
- **Context-aware replies** — reads N previous messages (configurable 1–50) to understand the conversation thread before generating a response
- **Multi-provider AI** — supports Anthropic Claude (Haiku / Sonnet / Opus) and any OpenAI-compatible endpoint (local LLM, 9router, etc.)
- **Custom persona per group** — set a different character, tone, and topic for each group
- **Smart silence** — random reply probability creates the impression of selective human attention

### 💬 Human-Like Behavior
- **Natural typing delay** — waits 900ms–2300ms before sending, simulating human typing speed
- **Reply queue** — serializes responses with minimum intervals, never floods the chat
- **Vietnamese-first** — defaults to Vietnamese, switches language based on what the user writes
- **No AI tells** — system prompt explicitly forbids: bullet lists, "As an AI…", "Certainly!", formal structures
- **Emoji/sticker handling** — short playful responses to emoji-only messages, no hallucinated image descriptions

### 🎯 Group & User Management
- **160+ groups simultaneously** — each with independent configuration and AI instance
- **119+ user (DM) conversations** — same AI engine for private messages
- **Per-group enable/disable** — toggle AI presence per group with one click
- **SCAN** — analyze recent group messages on demand
- **Tracked users** — prioritize replies to specific members

### 😄 Emoji Reactions
- Auto-react to messages with configurable emoji
- "React when replied to" mode — only react if someone replies to a tracked message
- Random reaction — react randomly to a percentage of messages

### 🖼️ Image Reply Library
- Upload a media library of images
- AI randomly selects and sends images as part of replies (configurable %)
- Per-group image enable/disable

### 📊 Event Bot
Auto-post engaging content to groups on a schedule:
- `life_question` — open-ended life questions
- `fun_question` — humor & casual chat starters
- `community_question` — group feedback & community building
- `crypto_quiz` — trading knowledge quizzes
- `trading_psychology` — mindset & psychology discussions
- `mini_game` — interactive mini games
- `open_discussion` — free discussion prompts
- `poll` — Telegram native polls

### 📈 Analytics Dashboard
- Total replies counter
- Total reactions counter
- Per-group reply statistics
- Live activity log

---

## 🏗️ Architecture

```
E:\Bot Tele\
├── electron/
│   ├── main.js          # Main process — Telegram client, AI engine, all IPC handlers
│   ├── eventBot.js      # Event scheduling — polls, questions, auto-post
│   └── preload.js       # Secure IPC bridge (renderer ↔ main)
├── src/
│   ├── App.jsx          # React root + routing
│   ├── components/
│   │   ├── MatrixRain.jsx    # Animated background (canvas)
│   │   ├── StatusBar.jsx     # Top bar — connection status, user, time
│   │   └── Sidebar.jsx       # Navigation
│   └── pages/
│       ├── Login.jsx         # Telegram phone/OTP/2FA authentication
│       ├── Dashboard.jsx     # Overview & live activity log
│       ├── Groups.jsx        # Group list + per-group config modal
│       ├── Users.jsx         # DM conversation list + config
│       ├── Quick.jsx         # Quick actions & media upload
│       └── Settings.jsx      # AI provider config (Claude / OpenAI-compatible)
├── .env.example         # API key reference (never commit real keys)
├── .gitignore
└── package.json
```

### Data Flow

```
Telegram Message Received (GramJS)
        │
        ▼
  Check: group enabled? → message not already handled?
        │
        ▼
  Fetch context: last N messages from group history
        │
        ▼
  Build system prompt: persona + topic + rules + time context
        │
        ▼
  Random check: should we reply this time? (probability %)
        │
        ▼
  Wait: 900ms – 2300ms (human typing simulation)
        │
        ▼
  Call AI: Claude / OpenAI-compatible endpoint
        │
        ▼
  Send reply via GramJS → Telegram
        │
        ▼
  Optional: send emoji reaction
  Optional: send image from media library
```

---

## 🚀 Getting Started

### Prerequisites
- Windows 10/11
- Node.js 18+
- Telegram account
- API credentials from [my.telegram.org/apps](https://my.telegram.org/apps)
- At least one AI API key (Anthropic Claude recommended)

### Installation

```bash
# Clone the repository
git clone https://github.com/QuocBaoLabs/phantom-telegram-ai.git
cd phantom-telegram-ai

# Install dependencies
npm install

# Start in development mode
npm run dev
```

Or use the included installer:
```batch
install.bat   # installs dependencies
open.bat      # launches the app
```

### First Launch

1. **Login** — enter your Telegram phone number → receive OTP → enter 2FA password if enabled
2. **Settings** — choose AI provider (Claude or OpenAI-compatible), paste your API key
3. **Groups** — your Telegram groups load automatically → toggle ON for any group
4. **Config** — click CONFIG on any group to set persona, topic, reply mode, and event bot

---

## 🔧 Configuration

### AI Provider Options

#### Option A — Anthropic Claude (Recommended)
```
Provider: Anthropic Claude
Model:    claude-haiku-4-5  (fast & cheap)
          claude-sonnet-4-6 (balanced)
          claude-opus-4-7   (most capable)
API Key:  sk-ant-...
```

#### Option B — OpenAI-Compatible Endpoint
```
Provider: Local AI / OpenAI-compatible
Base URL: http://localhost:20128/v1  (local)
          https://your-id.9router.com/v1  (tunnel/remote)
API Key:  (leave blank if not required)
Models:   gpt-4o, gpt-4o-mini, Llama 3.3, DeepSeek, or custom
```

### Per-Group Settings

| Setting | Description |
|---|---|
| **Group Topic** | Short description — AI uses this to understand context (e.g., "crypto trading group") |
| **Persona / Prompt** | Custom character instruction. Default: friendly Vietnamese group member |
| **Reply Mode** | Reply to all messages / replies only |
| **Reply Probability** | 10%–100% — lower = more human-like, selective |
| **Context Depth** | 1–50 messages read before replying. More = smarter but slower |
| **Emoji Reaction** | Which emoji to react with, and when |
| **Image Reply** | Probability of attaching an image from media library |
| **Tracked Users** | Users whose messages always get a reply |
| **Event Bot** | Enable/disable auto-posting polls & questions |

### Default System Prompt Philosophy

```
You are a real person participating in a Telegram group — not a chatbot.
Your job is to read the conversation and reply naturally, like a group member.

Mandatory rules:
- Reply in Vietnamese by default; switch language to match the user
- Keep replies short and natural — avoid AI assistant language patterns
- Never start with "As an AI…", "Certainly!", "Of course!"
- No bullet points or numbered lists in casual conversation
- If you don't understand a sticker/image, respond briefly without guessing its content
- Never reveal you are an AI or mention a system prompt
- Never repeat the same phrase twice in a row
```

---

## 🔐 Security & Privacy

All credentials are stored locally via **electron-store** (OS-level encrypted storage):
- `%APPDATA%\phantom-telegram-ai\config.json` on Windows
- Never transmitted to any third party
- API keys only leave your machine to reach the configured AI provider endpoint

**What is NOT committed to this repository:**
- Telegram session tokens
- API keys
- Group IDs or chat IDs
- User lists or tracked contacts
- Message history or reply logs

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Desktop Runtime** | Electron 33 |
| **Frontend** | React 18 + Vite 6 + Tailwind CSS 3 |
| **Telegram Client** | GramJS (telegram npm package) — full MTProto |
| **AI (Primary)** | Anthropic Claude SDK (`@anthropic-ai/sdk`) |
| **AI (Fallback)** | Any OpenAI-compatible endpoint via fetch |
| **Persistence** | electron-store (encrypted local JSON) |
| **UI Theme** | Hacker terminal — monospace green-on-black with Matrix rain |

---

## ⚠️ Disclaimer

PHANTOM is a personal productivity tool for managing AI-assisted communication. Use responsibly and in accordance with Telegram's Terms of Service. The author is not responsible for misuse.

---

<div align="center">

Built with 🖤 by **[QuocBaoLabs](https://github.com/QuocBaoLabs)**

*Stay in the shadows.*

</div>
