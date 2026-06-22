# 🎤 Voice 2-Way System - Final Documentation

> **Status:** ✅ HOÀN THÀNH - Không cần động vào Open WebUI nữa
> 
> **Date:** 2026-06-22

---

## 📋 Tổng Quan Hệ Thống

### Kiến Trúc

```
┌─────────────────────────────────────────────────────────┐
│  Frontend Voice (localhost:5173)                        │
│  - React + TypeScript + Vite                            │
│  - Web Speech API (STT vi-VN, TTS en-US)               │
│  - Avatar UI với 4 states                               │
└─────────────┬───────────────────────────────────────────┘
              │ HTTP REST API
              ▼
┌─────────────────────────────────────────────────────────┐
│  Open WebUI Backend (localhost:3000)                    │
│  - API Gateway                                          │
│  - Chat Completions Endpoint                            │
│  - RAG Collection "test"                                │
└─────────────┬───────────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────┐
│  Ollama (localhost:11434)                               │
│  - Model: gemma2:2b (2.1 GB)                           │
│  - Running on CPU 100%                                  │
└─────────────────────────────────────────────────────────┘
```

---

## 🗂️ Cấu Trúc Project

```
open-webui-main/
├── new-frontend/               # Frontend Voice riêng biệt
│   ├── src/
│   │   ├── App.tsx            # Main UI component
│   │   ├── hooks/
│   │   │   └── useVoiceAssistant.ts  # Voice logic hook
│   │   ├── contexts/
│   │   │   └── UIContextProvider.tsx  # Admin Portal context
│   │   ├── components/
│   │   │   ├── AdminPortalWithContext.tsx
│   │   │   └── FloatingChatWidget.tsx
│   │   └── services/
│   │       └── audioService.ts       # Audio utilities (unused)
│   ├── dist/                  # Build output (serve này)
│   ├── package.json
│   ├── vite.config.ts
│   └── .env                   # API config
│
├── VOICE_SYSTEM_FINAL.md      # File này (documentation)
├── OPTIMIZED_FINAL.md         # Optimization notes (cũ)
├── VIETNAMESE_STT.md          # STT config notes (cũ)
└── plan-speaker-emotion-embedding.md  # Future feature (chưa làm)
```

---

## ⚙️ File Cấu Hình

### `.env` (new-frontend/.env)

```env
VITE_OPEN_WEBUI_API_KEY=sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f
VITE_OPEN_WEBUI_API_BASE_URL=http://localhost:3000/api
```

**Lưu ý:** 
- ❌ **KHÔNG BAO GIỜ** thay đổi 2 giá trị này
- ✅ Giá trị này match với Open WebUI backend
- ✅ Nếu Open WebUI đổi port, chỉ sửa `VITE_OPEN_WEBUI_API_BASE_URL`

---

## 🎯 Voice Flow Hoàn Chỉnh

```
1. IDLE (Sẵn sàng)
   │
   │ User nhấn MIC/Avatar
   ▼
2. LISTENING (Đang nghe - 8s timeout)
   │ Web Speech Recognition API (vi-VN)
   │ 
   │ Nhận diện xong
   ▼
3. THINKING (Đang xử lý)
   │ POST /api/chat/completions
   │ Model: gemma2:2b
   │ Stream: true
   │ Context injection: Admin Portal (nếu có)
   │
   │ Response streaming
   ▼
4. SPEAKING (Đang nói)
   │ Web Speech Synthesis API (en-US)
   │ Rate: 1.2x
   │
   │ TTS onEnd callback
   ▼
5. IDLE (Quay về)
```

---

## 🔧 Tech Stack

### Frontend
- **React 18** + **TypeScript 5**
- **Vite 8** - Build tool
- **Tailwind CSS** - Styling
- **Web Speech API** - STT + TTS (browser native)

### Backend (Open WebUI - KHÔNG ĐỘNG VÀO)
- **Python FastAPI**
- **Ollama** - LLM runtime
- **Vector DB** - RAG collections

### Model
- **gemma2:2b** (2.1 GB)
- **CPU only** (no GPU)
- **Response time:** ~60-90 giây (limitation phần cứng)

---

## 🚀 Cách Chạy Hệ Thống

### Bước 1: Start Open WebUI (Backend)
```bash
# Terminal 1
cd /path/to/open-webui
docker compose up
# hoặc
./start.sh
```

**Kiểm tra:** http://localhost:3000 phải load được UI

### Bước 2: Start Frontend Voice
```bash
# Terminal 2
cd /home/chinhan/Downloads/open-webui-main/new-frontend
npm run dev
```

**Truy cập:** http://localhost:5173

### Bước 3: Verify Ollama
```bash
ollama ps
# Phải thấy: gemma2:2b đang chạy
```

---

## 📝 API Endpoints Sử Dụng

### 1. Chat Completions
```
POST http://localhost:3000/api/chat/completions
Headers:
  - Content-Type: application/json
  - Authorization: Bearer sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f

Body:
{
  "model": "gemma2:2b",
  "messages": [
    {"role": "system", "content": "..."},
    {"role": "user", "content": "Xin chào"}
  ],
  "stream": true,
  "files": [{"id": "...", "type": "collection"}]  // Optional RAG
}
```

### 2. Knowledge Sources (RAG)
```
GET http://localhost:3000/api/v1/knowledge/
Headers:
  - Authorization: Bearer sk-...

Response:
{
  "items": [
    {"id": "xxx", "name": "test", ...}
  ]
}
```

### 3. User Settings (System Prompt)
```
GET http://localhost:3000/api/v1/users/user/settings
Headers:
  - Authorization: Bearer sk-...

Response:
{
  "ui": {
    "system": "You are a helpful assistant..."
  }
}
```

---

## 🎨 UI Components

### Avatar States

| State | Color | Animation | Trigger |
|-------|-------|-----------|---------|
| **idle** | White border | Float | Default |
| **listening** | Green | Wave bars + ripples | Mic pressed |
| **thinking** | Orange | 3 dots bounce | Processing |
| **speaking** | Blue | Wave bars + ripples | TTS playing |

### Input Controls

1. **MIC Button** (footer)
   - Click → Start/Stop listening
   - Red ring khi listening
   - Cyan ring khi speaking

2. **Avatar Circle** (center)
   - Click → Start listening
   - Visual feedback cho từng state

3. **Text Input** (footer)
   - Manual typing (alternative)
   - Disabled khi thinking

4. **RAG Collection Toggle** (footer)
   - Collection "test" auto-selected
   - Click để toggle on/off

---

## ⚠️ Những Gì KHÔNG Được Làm

### ❌ KHÔNG BAO GIỜ:

1. **Sửa Open WebUI Backend**
   - Không sửa Python code
   - Không sửa database
   - Không sửa Ollama config

2. **Thay Đổi API Key**
   - `sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f` là hardcoded
   - Open WebUI backend expect key này

3. **Đổi Model Trong Code**
   - Luôn dùng `gemma2:2b`
   - Đã xóa `qwen2.5:1.5b` hoàn toàn

4. **Động Vào Folder Backend**
   - Backend là black box
   - Chỉ gọi API

---

## ✅ Những Gì CÓ THỂ Làm

### ✅ AN TOÀN:

1. **Sửa Frontend UI**
   - Tailwind classes
   - Avatar animations
   - Layout changes

2. **Tối Ưu Voice Logic**
   - STT timeout (hiện tại: 8s)
   - TTS rate (hiện tại: 1.2x)
   - Error messages

3. **Thêm Features Frontend**
   - Conversation history UI
   - Export chat
   - Voice settings panel

4. **Build & Deploy Frontend**
   ```bash
   npm run build
   # dist/ có thể serve độc lập
   ```

---

## 🐛 Troubleshooting

### Vấn Đề 1: "Thinking" Treo Mãi

**Nguyên nhân:** Open WebUI backend không chạy hoặc Ollama chậm

**Giải pháp:**
```bash
# Check backend
curl http://localhost:3000/api/health

# Check Ollama
ollama ps

# Warm model
ollama run gemma2:2b "test"
```

### Vấn Đề 2: STT Không Nhận Diện

**Nguyên nhân:** Browser không có quyền mic hoặc không hỗ trợ

**Giải pháp:**
- Dùng Chrome/Edge (không dùng Firefox)
- Cho phép quyền microphone
- Nói rõ ràng, tiếng Việt

### Vấn Đề 3: TTS Không Đọc

**Nguyên nhân:** Browser TTS không khả dụng

**Giải pháp:**
- Check console F12 có lỗi không
- Thử browser khác
- Volume không bị mute

### Vấn Đề 4: CORS Error

**Nguyên nhân:** Frontend gọi API bị chặn

**Giải pháp:**
- Đảm bảo Open WebUI chạy đúng port 3000
- Check `.env` đúng URL

---

## 📊 Performance Metrics

### Measured Timings (CPU Only)

| Bước | Thời gian | Có thể tối ưu? |
|------|-----------|----------------|
| **STT** (browser) | 0-2s | ❌ (browser native) |
| **Network** | <1s | ❌ (localhost) |
| **AI Processing** | 60-90s | ❌ (CPU limitation) |
| **TTS** (browser) | 1-3s | ✅ (rate 1.2 → 1.5) |
| **Total** | ~65-95s | Chủ yếu chờ AI |

**Lưu ý:** Thời gian AI processing phụ thuộc hoàn toàn vào CPU. GPU sẽ giảm xuống ~2-4s.

---

## 🔮 Future Enhancements (Chưa Làm)

### Layer 3: Speaker & Emotion Embedding
- File: `plan-speaker-emotion-embedding.md`
- Chức năng: Nhận diện người nói + cảm xúc
- Status: ⏸️ ĐỂ SAU (voice basic phải ổn định trước)

### Other Ideas
- [ ] Conversation history persistence
- [ ] Voice commands (ví dụ: "Dừng lại", "Lặp lại")
- [ ] Multi-language TTS support
- [ ] Real-time transcription display
- [ ] Voice activity detection (VAD)

---

## 📦 Build & Deploy

### Development
```bash
cd new-frontend
npm run dev
# → http://localhost:5173
```

### Production Build
```bash
npm run build
# Output: dist/
```

### Serve Static
```bash
npm run preview
# hoặc
npx serve dist -p 5173
```

### Deploy Options
- **Vercel/Netlify:** Upload `dist/` folder
- **Docker:** Build image từ `dist/`
- **Nginx:** Serve `dist/` as static files

**Lưu ý:** Backend (Open WebUI) phải accessible từ client

---

## 🔐 Security Notes

1. **API Key Hardcoded**
   - `sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f` nằm trong `.env`
   - **KHÔNG** commit `.env` vào git
   - Production nên dùng env variables thật

2. **CORS**
   - Open WebUI phải allow origin từ frontend
   - Hiện tại: localhost → localhost (OK)

3. **Rate Limiting**
   - Open WebUI có thể limit requests
   - Frontend không có retry logic

---

## 📚 Dependencies

### Frontend (`package.json`)
```json
{
  "dependencies": {
    "react": "^18.x",
    "react-dom": "^18.x",
    "react-markdown": "^9.x",
    "remark-gfm": "^4.x"
  },
  "devDependencies": {
    "typescript": "^5.x",
    "vite": "^8.x",
    "tailwindcss": "^3.x",
    "@types/react": "^18.x"
  }
}
```

### Backend (Open WebUI - READ ONLY)
- Python 3.11+
- FastAPI
- Ollama client
- ChromaDB (vector store)

---

## 🎓 Key Learnings

### 1. Web Speech API Limitations
- **STT:** Chỉ Chrome/Edge hỗ trợ tốt
- **TTS:** Giọng tiếng Việt browser rất kém
- **Timeout:** Cần set timeout tránh treo

### 2. Streaming Response Handling
- Open WebUI stream format: `data: {...}\n`
- Cần buffer để xử lý incomplete JSON
- `[DONE]` signal kết thúc stream

### 3. Context Injection
- Admin Portal context được inject vào prompt
- Giúp AI biết user đang ở đâu
- Trade-off: tăng tokens = chậm hơn

### 4. Model Performance
- gemma2:2b trên CPU: ~90s/response
- Không thể optimize hơn mà không có GPU
- Model nhỏ hơn (0.5b) nhanh hơn nhưng chất lượng kém

---

## 📞 Support & Contact

### Khi Cần Debug

1. **Check Console Logs (F12)**
   - Emoji logs: 🎤 🔊 ✅ ❌
   - Dễ trace flow

2. **Check Network Tab**
   - POST `/api/chat/completions`
   - Xem request/response

3. **Check Ollama**
   ```bash
   ollama ps
   ollama logs
   ```

### Files Quan Trọng

| File | Purpose | Có thể sửa? |
|------|---------|-------------|
| `new-frontend/src/hooks/useVoiceAssistant.ts` | Voice logic | ✅ |
| `new-frontend/src/App.tsx` | UI | ✅ |
| `new-frontend/.env` | Config | ⚠️ (cẩn thận) |
| `new-frontend/vite.config.ts` | Build config | ✅ |

---

## ✨ Final Notes

### ✅ Đã Hoàn Thành
- [x] Voice 2-way (STT → AI → TTS)
- [x] Vietnamese STT support (vi-VN)
- [x] 4-state avatar UI
- [x] Admin Portal integration
- [x] RAG collection support
- [x] Context injection
- [x] Streaming response
- [x] Error handling
- [x] Refactored code structure

### ❌ Không Làm / Xóa Bỏ
- [x] Xóa `qwen2.5:1.5b` model
- [x] Không thêm `recognizedText` (text không hiện khi nói)
- [ ] Không làm Speaker/Emotion Embedding (Layer 3)

### 🎯 Kết Luận

**Hệ thống hoạt động đầy đủ, không cần động vào Open WebUI nữa.**

- Frontend: localhost:5173 (độc lập)
- Backend: localhost:3000 (black box)
- Communication: REST API only

**→ Chỉ cần `npm run dev` là chạy được.**

---

**Tài liệu này đủ để:**
- ✅ Hiểu toàn bộ hệ thống
- ✅ Maintain code
- ✅ Debug issues
- ✅ Extend features
- ✅ Deploy production

**Không cần động vào Open WebUI nữa!** 🎉
