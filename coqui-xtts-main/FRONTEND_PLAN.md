# Kế hoạch Frontend Quản lý Coqui XTTS

## 🎯 Mục tiêu
Tạo giao diện web đơn giản để quản lý và cấu hình Coqui XTTS service, cho phép người dùng:
- Thay đổi giọng nói tham chiếu (speaker reference)
- Test text-to-speech với các cài đặt khác nhau
- Quản lý các file giọng nói
- Monitor trạng thái service

---

## 🏗️ Kiến trúc

### Stack công nghệ
- **Frontend**: HTML + Vanilla JS (hoặc React nếu muốn mở rộng)
- **Styling**: Tailwind CSS (đã có trong project) hoặc CSS thuần
- **Backend API**: FastAPI đang chạy ở `http://localhost:8020`
- **Deployment**: Static files serve từ FastAPI

### Cấu trúc thư mục
```
coqui-xtts-main/
├── app.py                    # Backend API (đã có)
├── static/                   # Frontend assets
│   ├── index.html           # Trang chính
│   ├── css/
│   │   └── style.css        # Custom styles
│   ├── js/
│   │   ├── main.js          # Logic chính
│   │   ├── api.js           # API calls
│   │   └── audio.js         # Audio utilities
│   └── uploads/             # Uploaded speaker files
├── speaker_references/       # Thư mục lưu giọng tham chiếu
│   └── default.wav          # Giọng mặc định
└── config.json              # Cấu hình service
```

---

## 📋 Chức năng chi tiết

### 1. Dashboard / Trang chính
**Mục đích**: Hiển thị thông tin tổng quan và trạng thái service

**Components**:
- **Status Card**: 
  - Service status (running/stopped)
  - Device (CPU/GPU)
  - Model loaded (yes/no)
  - Uptime
  
- **Quick Stats**:
  - Số lượng synthesis requests hôm nay
  - Average response time
  - Số giọng tham chiếu đã lưu

**API cần**:
- `GET /health` - Lấy trạng thái service
- `GET /stats` - Lấy thống kê (cần implement)

---

### 2. Test Synthesis (Trang chính)
**Mục đích**: Test nhanh text-to-speech với các tham số

**UI Elements**:
```
┌─────────────────────────────────────┐
│  Text to Speech Test                │
├─────────────────────────────────────┤
│  Text Input (Vietnamese):           │
│  ┌─────────────────────────────────┐│
│  │ Xin chào, đây là test...       ││
│  └─────────────────────────────────┘│
│                                     │
│  Speaker Reference:                 │
│  ┌─────────────────────────────────┐│
│  │ [▼] default.wav              [▶]││
│  └─────────────────────────────────┘│
│                                     │
│  Speed: [====|====] 1.0             │
│  Language: [▼] Vietnamese (vi)      │
│                                     │
│  [🎤 Generate Speech]  [⏹ Stop]     │
│                                     │
│  Audio Player:                      │
│  [▶ ─────●──────────── 00:03]      │
│  [📥 Download MP3]                  │
└─────────────────────────────────────┘
```

**Chức năng**:
- Nhập text tiếng Việt (textarea, max 1000 chars)
- Chọn speaker reference từ dropdown
- Preview speaker reference (play button mini)
- Điều chỉnh speed (slider 0.5 - 2.0)
- Chọn language (dropdown: vi, en, zh-cn, etc.)
- Generate button → gọi API → play audio inline
- Download generated audio
- Show loading state khi đang generate

**API**:
- `POST /v1/audio/speech` - Generate speech
  ```json
  {
    "input": "text here",
    "voice": "/path/to/speaker.wav",
    "speed": 1.0,
    "response_format": "mp3"
  }
  ```

---

### 3. Speaker Management (Quản lý giọng nói)
**Mục đích**: Upload và quản lý các file giọng tham chiếu

**UI Elements**:
```
┌─────────────────────────────────────┐
│  Speaker References                 │
├─────────────────────────────────────┤
│  [📤 Upload New Speaker]            │
│                                     │
│  ┌─────────────────────────────────┐│
│  │ 📁 default.wav        [▶] [❌]  ││
│  │ Size: 1.2 MB                    ││
│  │ Duration: 00:15                 ││
│  │ ───────────────────────────────  ││
│  │ 📁 female_voice.wav   [▶] [❌]  ││
│  │ Size: 800 KB                    ││
│  │ Duration: 00:10                 ││
│  │ ───────────────────────────────  ││
│  │ 📁 male_voice.wav     [▶] [❌]  ││
│  │ Size: 950 KB                    ││
│  │ Duration: 00:12                 ││
│  └─────────────────────────────────┘│
│                                     │
│  [⭐ Set as Default]                │
└─────────────────────────────────────┘
```

**Chức năng**:
- Upload file audio (mp3/wav, max 10MB)
  - Validate: duration 5-30s, mono/stereo OK
  - Auto convert to 16kHz mono WAV
- List tất cả speakers đã lưu
- Play preview từng speaker
- Delete speaker (confirm dialog)
- Set default speaker
- Show metadata: filesize, duration, sample rate

**API cần implement**:
- `GET /api/speakers` - List all speakers
  ```json
  {
    "speakers": [
      {
        "id": "default",
        "filename": "default.wav",
        "path": "/path/to/default.wav",
        "size": 1234567,
        "duration": 15.3,
        "is_default": true
      }
    ]
  }
  ```
  
- `POST /api/speakers/upload` - Upload new speaker
  - Form data: file (multipart)
  - Response: speaker info

- `DELETE /api/speakers/{speaker_id}` - Delete speaker

- `PUT /api/speakers/{speaker_id}/default` - Set as default

- `GET /api/speakers/{speaker_id}/audio` - Download/stream speaker audio

---

### 4. Settings (Cài đặt)
**Mục đích**: Cấu hình service parameters

**Sections**:

**Model Settings**:
- Model path (read-only, show current)
- Device (CPU/CUDA) - display only
- Max concurrent requests (slider 1-10)

**Audio Settings**:
- Default sample rate (dropdown: 16000, 22050, 24000)
- Default response format (mp3/wav)
- Default speed (0.5 - 2.0)

**Advanced**:
- Enable CORS (checkbox)
- Allowed origins (textarea)
- Request timeout (seconds)
- Max text length (characters)

**API cần implement**:
- `GET /api/config` - Get current config
- `PUT /api/config` - Update config
  ```json
  {
    "max_concurrent": 5,
    "default_sample_rate": 24000,
    "default_format": "mp3",
    "default_speed": 1.0,
    "cors_enabled": true,
    "allowed_origins": ["*"],
    "request_timeout": 120,
    "max_text_length": 1000
  }
  ```

---

### 5. History/Logs (Optional, Phase 2)
**Mục đích**: Xem lịch sử requests và logs

**Features**:
- List recent synthesis requests
- Show request details (text, speaker, params, timestamp)
- Play generated audio from history
- Export logs
- Clear history

**API**:
- `GET /api/history?limit=50` - Get recent requests
- `GET /api/logs?lines=100` - Get service logs
- `DELETE /api/history` - Clear history

---

## 🎨 UI/UX Design

### Theme
- **Style**: Modern, clean, minimal
- **Colors**: 
  - Primary: `#C4612F` (terracotta - từ design_sense)
  - Background: `#F7F4EF` (warm cream)
  - Surface: `#FFFFFF`
  - Text: `#1F2421`
  - Border: `#E7E1D7`
  
- **Typography**:
  - Headers: Playfair Display / DM Serif Display
  - Body: Inter 300-500
  
### Layout
- Single page app với tabs/sections
- Responsive (desktop first, mobile friendly)
- Sticky header với status indicator
- Toast notifications cho actions

### Components cần thiết
- Button (primary, secondary, danger)
- Input (text, textarea, file upload)
- Dropdown/Select
- Slider (range input)
- Audio player (custom controls)
- Loading spinner
- Toast notification
- Modal/Dialog
- Card container

---

## 🔧 Implementation Plan

### Phase 1: Core Features (MVP)
**Timeline: 2-3 ngày**

**Day 1: Backend API enhancements**
1. Add static file serving to FastAPI
   ```python
   from fastapi.staticfiles import StaticFiles
   app.mount("/", StaticFiles(directory="static", html=True), name="static")
   ```

2. Implement speaker management endpoints:
   - `GET /api/speakers`
   - `POST /api/speakers/upload`
   - `DELETE /api/speakers/{id}`
   - `PUT /api/speakers/{id}/default`

3. Add config endpoints:
   - `GET /api/config`
   - `PUT /api/config`
   - Load config from `config.json` at startup

4. Update `/v1/audio/speech` endpoint:
   - Accept `voice` parameter as speaker ID or path
   - Add validation for text length
   - Add request logging

**Day 2: Frontend - Test Synthesis**
1. Create `static/index.html` với layout cơ bản
2. Implement test synthesis form:
   - Text input với character counter
   - Speaker selector (fetch từ API)
   - Speed slider
   - Generate button → API call
3. Audio player integration:
   - Display generated audio
   - Download button
4. Loading states và error handling

**Day 3: Frontend - Speaker Management**
1. Speaker list view:
   - Fetch và hiển thị speakers
   - Play preview button
   - Delete confirmation
2. Upload functionality:
   - File input với drag-drop
   - Validation (size, format)
   - Upload progress
   - Auto-refresh list after upload
3. Set default speaker

### Phase 2: Enhanced Features (Optional)
**Timeline: 2 ngày**

**Day 4: Settings & Polish**
1. Settings page/tab
2. Config management UI
3. Toast notifications
4. Better error messages
5. Mobile responsive adjustments

**Day 5: History & Monitoring**
1. Request history logging
2. History viewer UI
3. Service logs viewer
4. Export functionality

---

## 🚀 Quick Start Implementation

### Bước 1: Update backend (app.py)

```python
# Thêm vào app.py

from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import json
import os
from pathlib import Path

# Config
CONFIG_FILE = "config.json"
SPEAKER_DIR = Path("speaker_references")
SPEAKER_DIR.mkdir(exist_ok=True)

# Load config
def load_config():
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE) as f:
            return json.load(f)
    return {
        "default_speaker": "default.wav",
        "default_speed": 1.0,
        "default_format": "mp3",
        "max_text_length": 1000
    }

config = load_config()

# Endpoints mới
@app.get("/api/speakers")
def list_speakers():
    speakers = []
    for f in SPEAKER_DIR.glob("*.wav"):
        speakers.append({
            "id": f.stem,
            "filename": f.name,
            "path": str(f),
            "size": f.stat().st_size,
            "is_default": f.name == config["default_speaker"]
        })
    return {"speakers": speakers}

@app.post("/api/speakers/upload")
async def upload_speaker(file: UploadFile = File(...)):
    # Validate file
    if not file.filename.endswith(('.wav', '.mp3')):
        raise HTTPException(400, "Only WAV/MP3 allowed")
    
    # Save file
    dest = SPEAKER_DIR / file.filename
    with open(dest, "wb") as f:
        f.write(await file.read())
    
    # Convert to 16kHz mono WAV
    convert_to_wav(str(dest), str(dest.with_suffix('.wav')))
    
    return {"message": "Uploaded successfully", "filename": file.filename}

@app.delete("/api/speakers/{speaker_id}")
def delete_speaker(speaker_id: str):
    path = SPEAKER_DIR / f"{speaker_id}.wav"
    if path.exists():
        path.unlink()
        return {"message": "Deleted"}
    raise HTTPException(404, "Speaker not found")

@app.put("/api/speakers/{speaker_id}/default")
def set_default_speaker(speaker_id: str):
    path = SPEAKER_DIR / f"{speaker_id}.wav"
    if not path.exists():
        raise HTTPException(404, "Speaker not found")
    
    config["default_speaker"] = path.name
    with open(CONFIG_FILE, "w") as f:
        json.dump(config, f, indent=2)
    
    return {"message": "Set as default"}

@app.get("/api/config")
def get_config():
    return config

@app.put("/api/config")
def update_config(new_config: dict):
    config.update(new_config)
    with open(CONFIG_FILE, "w") as f:
        json.dump(config, f, indent=2)
    return {"message": "Config updated"}

# Serve static files
app.mount("/", StaticFiles(directory="static", html=True), name="static")
```

### Bước 2: Create HTML template (static/index.html)

```html
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Coqui XTTS Control Panel</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        /* Custom styles here */
    </style>
</head>
<body class="bg-[#F7F4EF]">
    <div class="container mx-auto p-6">
        <header class="mb-8">
            <h1 class="text-4xl font-serif font-bold text-[#1F2421]">
                Coqui <span class="italic text-[#C4612F]">XTTS</span> Control Panel
            </h1>
            <div id="status" class="mt-2 text-sm"></div>
        </header>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Test Synthesis Card -->
            <div class="bg-white rounded-xl p-6 shadow-sm border border-[#E7E1D7]">
                <h2 class="text-2xl font-serif mb-4">Test Synthesis</h2>
                <!-- Form here -->
            </div>

            <!-- Speaker Management Card -->
            <div class="bg-white rounded-xl p-6 shadow-sm border border-[#E7E1D7]">
                <h2 class="text-2xl font-serif mb-4">Speaker References</h2>
                <!-- Speaker list here -->
            </div>
        </div>
    </div>

    <script src="/js/api.js"></script>
    <script src="/js/main.js"></script>
</body>
</html>
```

### Bước 3: JavaScript (static/js/main.js)

```javascript
// Main application logic
class CoquiApp {
    constructor() {
        this.currentAudio = null;
        this.init();
    }

    async init() {
        await this.loadStatus();
        await this.loadSpeakers();
        this.setupEventListeners();
    }

    async loadStatus() {
        const status = await fetch('/health').then(r => r.json());
        document.getElementById('status').innerHTML = `
            <span class="inline-flex items-center">
                <span class="w-2 h-2 rounded-full ${status.status === 'ok' ? 'bg-green-500' : 'bg-red-500'} mr-2"></span>
                ${status.status === 'ok' ? 'Running' : 'Offline'} • 
                Device: ${status.device || 'CPU'} • 
                Model: ${status.model_loaded ? 'Loaded' : 'Not loaded'}
            </span>
        `;
    }

    async loadSpeakers() {
        const data = await fetch('/api/speakers').then(r => r.json());
        // Render speakers list
    }

    async synthesizeSpeech() {
        const text = document.getElementById('text-input').value;
        const speaker = document.getElementById('speaker-select').value;
        const speed = document.getElementById('speed-slider').value;

        const response = await fetch('/v1/audio/speech', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ input: text, voice: speaker, speed: parseFloat(speed) })
        });

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        
        // Play audio
        this.currentAudio = new Audio(url);
        this.currentAudio.play();
    }

    setupEventListeners() {
        // Add event listeners
    }
}

// Initialize app
const app = new CoquiApp();
```

---

## 📝 Testing Checklist

### Backend
- [ ] `/api/speakers` returns list correctly
- [ ] Upload speaker works với mp3 và wav
- [ ] Delete speaker removes file
- [ ] Set default updates config.json
- [ ] `/v1/audio/speech` accepts voice parameter
- [ ] Config endpoints work

### Frontend
- [ ] Status indicator updates correctly
- [ ] Text synthesis generates audio
- [ ] Audio plays inline
- [ ] Download button works
- [ ] Speaker list loads
- [ ] Upload speaker works
- [ ] Delete speaker confirms và removes
- [ ] Set default speaker updates UI
- [ ] Responsive trên mobile
- [ ] Error messages show properly

---

## 🎯 Success Criteria

MVP hoàn thành khi:
1. ✅ User có thể test synthesis với text bất kỳ
2. ✅ User có thể upload speaker reference mới
3. ✅ User có thể chọn speaker từ dropdown
4. ✅ User có thể delete speakers
5. ✅ User có thể set default speaker
6. ✅ Audio play inline sau khi generate
7. ✅ UI responsive và dễ sử dụng
8. ✅ Error handling rõ ràng

---

## 🔮 Future Enhancements

### Phase 3+ (Nice to have)
- [ ] Batch synthesis (multiple texts)
- [ ] Voice cloning wizard (guided upload)
- [ ] Audio waveform visualization
- [ ] Compare speakers side-by-side
- [ ] Preset collections (male/female/child voices)
- [ ] Speaker metadata (tags, description)
- [ ] Export/import speaker collections
- [ ] API key authentication
- [ ] Multi-user support
- [ ] Docker deployment
- [ ] CI/CD pipeline

---

## 📚 Resources

### Documentation cần tham khảo
- FastAPI Docs: https://fastapi.tiangolo.com/
- Coqui TTS: https://github.com/coqui-ai/TTS
- Web Audio API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- Tailwind CSS: https://tailwindcss.com/

### Libraries có thể dùng
- **Frontend**:
  - Tailwind CSS (styling)
  - Alpine.js (nếu cần reactivity đơn giản)
  - WaveSurfer.js (audio waveform)
  - Dropzone.js (drag-drop upload)
  
- **Backend**:
  - pydub (audio processing)
  - python-multipart (file upload)

---

## 🚨 Known Issues & Considerations

1. **CUDA Driver**: Hiện tại chạy CPU, cần update driver nếu muốn GPU
2. **Model Loading**: Lần đầu load model mất 5-10s, cần loading indicator
3. **Large Files**: Upload lớn (>10MB) có thể timeout, cần streaming
4. **Concurrent Requests**: CPU có thể chậm nếu nhiều requests đồng thời
5. **Browser Compatibility**: Test trên Chrome/Firefox/Safari
6. **CORS**: Nếu frontend khác domain, cần config CORS properly

---

## ✅ Getting Started

```bash
# 1. Create directory structure
cd /home/chinhan/Downloads/open-webui-main/coqui-xtts-main
mkdir -p static/{js,css} speaker_references

# 2. Update app.py (add endpoints above)

# 3. Create index.html in static/

# 4. Create JavaScript files

# 5. Restart service
.venv/bin/python app.py

# 6. Open browser
# http://localhost:8020
```

---

**Document Version**: 1.0  
**Created**: 2026-06-22  
**Author**: Claude Code  
**Project**: Coqui XTTS Frontend Control Panel
