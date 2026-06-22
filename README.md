# 🎤 Voice for Agents - Open WebUI with 2-Way Voice System

<div align="center">

![Voice Assistant Banner](banner.png)

**An intelligent voice-enabled chat system powered by Open WebUI, Ollama, and Web Speech API**

[![Version](https://img.shields.io/badge/version-0.9.6-blue.svg)](https://github.com/chinhanxt/voice-for-Agents)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-production-success.svg)](https://github.com/chinhanxt/voice-for-Agents)

</div>

---

## 🌟 Overview

**Voice for Agents** is a comprehensive voice-enabled AI assistant system built on top of Open WebUI. It features real-time speech-to-text (STT) and text-to-speech (TTS) capabilities, providing a seamless conversational experience with AI models through Ollama.

### ✨ Key Features

- 🎙️ **Real-time Voice Input** - Vietnamese speech recognition (vi-VN)
- 🔊 **Natural Voice Output** - English text-to-speech (en-US)
- 🤖 **AI-Powered Responses** - Integration with Ollama (Gemma2:2b model)
- 🎨 **Interactive Avatar UI** - Visual feedback with 4 states (idle, listening, thinking, speaking)
- 📚 **RAG Support** - Retrieval-Augmented Generation with document collections
- 🔐 **Admin Portal** - Management interface for system configuration
- ⚡ **Fast & Lightweight** - Optimized for performance on CPU

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Frontend Voice (localhost:5173)                        │
│  - React + TypeScript + Vite                            │
│  - Web Speech API (STT vi-VN, TTS en-US)               │
│  - Avatar UI with 4 states                              │
└─────────────┬───────────────────────────────────────────┘
              │ HTTP REST API
              ▼
┌─────────────────────────────────────────────────────────┐
│  Open WebUI Backend (localhost:3000)                    │
│  - API Gateway                                          │
│  - Chat Completions Endpoint                            │
│  - RAG Collection Management                            │
└─────────────┬───────────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────┐
│  Ollama (localhost:11434)                               │
│  - Model: gemma2:2b (2.1 GB)                           │
│  - CPU Optimized                                        │
└─────────────────────────────────────────────────────────┘
```

---

## 📂 Project Structure

```
open-webui-main/
├── new-frontend/               # Standalone Voice Frontend
│   ├── src/
│   │   ├── App.tsx            # Main UI component
│   │   ├── hooks/
│   │   │   └── useVoiceAssistant.ts  # Voice logic hook
│   │   ├── contexts/
│   │   │   └── UIContextProvider.tsx  # Admin Portal context
│   │   ├── components/        # UI components
│   │   └── AdminPortal.tsx    # Admin management interface
│   ├── package.json
│   └── vite.config.ts
│
├── backend/                    # Open WebUI Backend
│   └── ...
│
├── coqui-xtts-main/           # TTS Engine (Alternative)
│   └── ...
│
└── admin-backend/             # Admin API Backend
    └── ...
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18.13.0 or higher
- **Python** 3.10+
- **Ollama** installed and running
- Modern web browser with Web Speech API support

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/chinhanxt/voice-for-Agents.git
cd voice-for-Agents
```

2. **Install dependencies**
```bash
# Install frontend dependencies
npm install

# Install new-frontend dependencies
cd new-frontend
npm install
cd ..
```

3. **Setup Ollama**
```bash
# Pull the Gemma2 model
ollama pull gemma2:2b

# Start Ollama service
ollama serve
```

4. **Start the services**

**Terminal 1 - Open WebUI Backend:**
```bash
npm run dev
# Runs on http://localhost:3000
```

**Terminal 2 - Voice Frontend:**
```bash
cd new-frontend
npm run dev
# Runs on http://localhost:5173
```

5. **Access the application**
- Voice Interface: [http://localhost:5173](http://localhost:5173)
- Admin Portal: Click "Admin Portal" button in the voice interface
- Open WebUI: [http://localhost:3000](http://localhost:3000)

---

## 🎯 Usage

### Voice Assistant

1. **Click the microphone button** to start voice input
2. **Speak your question** in Vietnamese
3. **Wait for the AI response** - The avatar will show:
   - 🎧 **Listening** - Recording your voice
   - 🤔 **Thinking** - Processing your request
   - 💬 **Speaking** - Delivering the response
4. **Listen to the answer** in English

### Admin Portal

Access advanced features:
- View system status
- Configure voice settings
- Manage RAG collections
- Monitor conversation history

---

## 🛠️ Configuration

### Voice Settings

Edit `new-frontend/src/hooks/useVoiceAssistant.ts`:

```typescript
// Speech Recognition
const recognition = new webkitSpeechRecognition();
recognition.lang = 'vi-VN';  // Change language
recognition.continuous = false;
recognition.interimResults = false;

// Text-to-Speech
const utterance = new SpeechSynthesisUtterance(text);
utterance.lang = 'en-US';  // Change language
utterance.rate = 1.0;      // Adjust speed
utterance.pitch = 1.0;     // Adjust pitch
```

### API Configuration

Edit `new-frontend/src/hooks/useVoiceAssistant.ts`:

```typescript
const OPENWEBUI_API = 'http://localhost:3000/api/chat/completions';
const model = 'gemma2:2b';
const collection = 'test';  // RAG collection name
```

---

## 📚 Documentation

- [Voice System Documentation](VOICE_SYSTEM_FINAL.md)
- [Audio Configuration Guide](AUDIO_CONFIG_GUIDE.md)
- [Testing Guide](TESTING_GUIDE.md)
- [Quick Test Guide](QUICK_TEST_GUIDE_FIXES.md)
- [Completion Report](COMPLETION_REPORT.md)

---

## 🧪 Testing

### Run Frontend Tests
```bash
npm run test:frontend
```

### Run Linting
```bash
npm run lint
```

### Format Code
```bash
npm run format
```

---

## 🐛 Known Issues & Solutions

### Issue: Voice not recognized
- **Solution**: Ensure microphone permissions are granted in browser
- Check browser console for errors
- Verify `vi-VN` language support in your browser

### Issue: TTS not working
- **Solution**: Check browser Speech Synthesis API support
- Try different voices: `speechSynthesis.getVoices()`
- Ensure audio is not muted

### Issue: Ollama connection failed
- **Solution**: Verify Ollama is running: `curl http://localhost:11434/api/tags`
- Check Open WebUI backend logs
- Ensure model is pulled: `ollama list`

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 License

This project is based on [Open WebUI](https://github.com/open-webui/open-webui) and follows its licensing terms.

---

## 🙏 Acknowledgments

- **Open WebUI** - Core web interface framework
- **Ollama** - Local LLM runtime
- **Web Speech API** - Browser-based speech recognition and synthesis
- **React & TypeScript** - Frontend framework
- **Vite** - Build tool

---

## 📧 Contact

**Project Maintainer**: chinhanxt

**GitHub**: [https://github.com/chinhanxt/voice-for-Agents](https://github.com/chinhanxt/voice-for-Agents)

---

<div align="center">

**Made with ❤️ by chinhanxt**

⭐ Star this repo if you find it helpful!

</div>
