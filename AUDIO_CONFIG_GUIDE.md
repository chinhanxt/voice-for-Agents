# Hướng Dẫn Cấu Hình Audio Settings - Open WebUI

## 🎯 Mục Tiêu: Tăng Tốc Độ Voice Response

### Chiến Lược Tối Ưu:
1. **STT nhanh** - Whisper local (nếu có GPU) hoặc Web API
2. **TTS nhanh** - OpenAI TTS hoặc Web API  
3. **Model nhẹ** - Đã dùng gemma2:2b (tốt ✓)

---

## 📋 BƯỚC 1: Vào Admin Panel

1. Mở trình duyệt: `http://localhost:3000`
2. Đăng nhập với tài khoản admin
3. Click vào **icon avatar** (góc trên phải)
4. Chọn **"Admin Panel"** hoặc **"Settings"**

---

## 📋 BƯỚC 2: Cấu Hình STT (Speech-to-Text)

### Option A: Whisper API (Nhanh nhất, cần API key)
**Ưu điểm:** Nhanh (~1-2s), chính xác cao, hỗ trợ tiếng Việt tốt  
**Nhược điểm:** Tốn tiền ($0.006/phút)

```
Settings → Audio → Speech-to-Text
├─ STT Engine: "OpenAI"
├─ API Key: sk-... (OpenAI API key của bạn)
└─ Model: "whisper-1"
```

### Option B: Faster Whisper (Nhanh, miễn phí, cần server mạnh)
**Ưu điểm:** Miễn phí, nhanh nếu có GPU  
**Nhược điểm:** Cần cài đặt thêm dependencies

```
Settings → Audio → Speech-to-Text
├─ STT Engine: "Faster Whisper"
├─ Model: "base" hoặc "small" (nhẹ, nhanh)
└─ Device: "cuda" (nếu có GPU) hoặc "cpu"
```

### Option C: Web Speech API (Nhanh nhất, browser-based)
**Ưu điểm:** Instant, không cần server  
**Nhược điểm:** Chỉ work trong browser, không có server endpoint

```
Settings → Audio → Speech-to-Text
└─ STT Engine: "Web API"
```

⚠️ **LƯU Ý:** Nếu chọn Web API, code frontend sẽ tự động fallback sang browser Web Speech Recognition.

---

## 📋 BƯỚC 3: Cấu Hình TTS (Text-to-Speech)

### Option A: OpenAI TTS (Nhanh + Chất lượng cao)
**Ưu điểm:** Giọng tự nhiên, nhanh (~2-3s cho đoạn ngắn)  
**Nhược điểm:** Tốn tiền ($15/1M chars)

```
Settings → Audio → Text-to-Speech
├─ TTS Engine: "OpenAI"
├─ API Key: sk-... (OpenAI API key)
├─ Model: "tts-1" (nhanh hơn tts-1-hd)
└─ Voice: "nova" hoặc "alloy" (giọng nữ tự nhiên)
```

### Option B: Web Speech Synthesis (Nhanh nhất, miễn phí)
**Ưu điểm:** Instant, miễn phí  
**Nhược điểm:** Giọng robot, browser-dependent

```
Settings → Audio → Text-to-Speech
└─ TTS Engine: "Web API"
```

### Option C: Piper (Local, miễn phí, chậm hơn)
**Ưu điểm:** Miễn phí, offline  
**Nhược điểm:** Giọng không tự nhiên bằng OpenAI

```
Settings → Audio → Text-to-Speech
├─ TTS Engine: "Piper"
└─ Voice Model: chọn model tiếng Việt nếu có
```

---

## 📋 BƯỚC 4: Tối Ưu Cho Tốc Độ

### ⚡ Cấu Hình ĐỀ XUẤT (Nhanh nhất):

#### Setup 1: OpenAI (Nhanh + Chất lượng, tốn tiền)
```
STT: OpenAI Whisper API
TTS: OpenAI TTS (model: tts-1)
Model AI: gemma2:2b (đã có ✓)
```
**→ Tốc độ:** STT 1-2s + AI 2-3s + TTS 2-3s = **~5-8s total**

#### Setup 2: Hybrid (Cân bằng)
```
STT: Web API (browser, instant)
TTS: OpenAI TTS (tts-1)
Model AI: gemma2:2b
```
**→ Tốc độ:** STT instant + AI 2-3s + TTS 2-3s = **~4-6s total**

#### Setup 3: Full Browser (Nhanh nhất, miễn phí)
```
STT: Web API
TTS: Web API
Model AI: gemma2:2b
```
**→ Tốc độ:** STT instant + AI 2-3s + TTS instant = **~2-3s total**  
**⚠️ Nhược điểm:** Giọng TTS không tự nhiên

---

## 📋 BƯỚC 5: Tối Ưu Thêm (Advanced)

### A. Giảm Độ Dài Response (Trong System Prompt)
```
Admin Panel → Settings → System Prompt
Thêm vào cuối: "Trả lời ngắn gọn, tối đa 2-3 câu."
```

### B. Enable Streaming TTS (Nếu engine hỗ trợ)
```
Settings → Audio → Advanced
└─ Enable Streaming: ✓
```
→ Bắt đầu phát audio khi AI còn đang gen text

### C. Pre-warm Model (Keep model loaded)
```
Ollama:
ollama run gemma2:2b "test"
```
→ Model sẽ stay in memory, response nhanh hơn

---

## 📋 BƯỚC 6: Verify Configuration

Sau khi cấu hình xong, chạy script test:

```bash
cd /home/chinhan/Downloads/open-webui-main
bash test-audio-endpoints.sh
```

**Kết quả mong đợi:**
- STT endpoint: HTTP 200 hoặc 400 (nhận file)
- TTS endpoint: HTTP 200 (trả về audio blob)

---

## 🎯 So Sánh Tốc Độ & Chi Phí

| Setup | STT | TTS | Tốc độ | Chi phí/tháng* | Chất lượng |
|-------|-----|-----|--------|---------------|------------|
| **OpenAI Full** | Whisper API | OpenAI TTS | ⚡⚡⚡ 5-8s | ~$10-30 | ⭐⭐⭐⭐⭐ |
| **Hybrid** | Web API | OpenAI TTS | ⚡⚡⚡⚡ 4-6s | ~$5-15 | ⭐⭐⭐⭐ |
| **Full Browser** | Web API | Web API | ⚡⚡⚡⚡⚡ 2-3s | $0 | ⭐⭐⭐ |
| **Full Local** | Faster Whisper | Piper | ⚡⚡ 8-15s | $0 | ⭐⭐⭐ |

*Giả sử ~100 voice queries/ngày

---

## 🚀 Quick Start (Chọn 1 trong 3)

### 🟢 Nếu bạn có OpenAI API key:
1. Settings → Audio → STT → OpenAI (whisper-1)
2. Settings → Audio → TTS → OpenAI (tts-1, voice: nova)
3. Nhập API key vào cả 2
4. Save

### 🟡 Nếu muốn tiết kiệm:
1. Settings → Audio → STT → Web API
2. Settings → Audio → TTS → OpenAI (tts-1)
3. Nhập OpenAI API key cho TTS
4. Save

### 🟠 Nếu muốn 100% miễn phí:
1. Settings → Audio → STT → Web API
2. Settings → Audio → TTS → Web API
3. Save

→ Sau đó test tại `http://localhost:5173`

---

## 🔍 Troubleshooting

### Lỗi 1: "STT endpoint 404"
→ Bạn đã chọn "Web API" → Đúng hành vi, frontend sẽ dùng browser API

### Lỗi 2: "TTS endpoint 404"  
→ Kiểm tra engine không phải "Web API", hoặc API key đúng

### Lỗi 3: "OpenAI API key invalid"
→ Verify key tại: https://platform.openai.com/api-keys

### Lỗi 4: "Faster Whisper not found"
→ Cần cài: `pip install faster-whisper`

### Lỗi 5: Voice chậm dù đã config
→ Check:
- Model gemma2:2b có đang loaded? (`ollama ps`)
- Response length có quá dài không?
- Network latency tới OpenAI?

---

## 📞 Cần Trợ Giúp?

Chạy diagnostic:
```bash
curl -X GET http://localhost:3000/api/configs \
  -H "Authorization: Bearer sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f" 2>/dev/null | jq .
```

Screenshot settings page và gửi cho tôi nếu gặp vấn đề!
