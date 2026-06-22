# Prompt cho AI Agent: Triển khai Voice 2 chiều (STT + TTS) — Nhiệm vụ CỐT LÕI

> Đây là task quan trọng nhất của dự án. Đọc kỹ toàn bộ trước khi code. Copy nội dung này dán cho Claude Code.

---

## Bối cảnh (Agent cần hiểu trước khi làm)

Tôi đã có:
- Open WebUI chạy tại `localhost:3000`, backend Ollama + model `gemma2:2b`, đã cấu hình RAG (knowledge collection "test").
- 1 frontend mới (React + Vite) chạy tại `localhost:5173`, đã gọi được `/api/chat/completions` thành công, có UI avatar trung tâm + khung chat.

**Nguyên tắc bất biến: TUYỆT ĐỐI không sửa code trong source Open WebUI.** Mọi logic mới viết trong project frontend mới. Open WebUI chỉ đóng vai trò backend API.

## Mục tiêu nhiệm vụ này

Biến luồng chat hiện tại (text → text) thành **voice 2 chiều thật**: người dùng nói → text → AI trả lời → đọc thành giọng nói, đồng bộ trạng thái với avatar trung tâm.

## API chính xác cần dùng (đã xác minh từ docs Open WebUI)

### 1. Speech-to-Text (STT)
```
POST http://localhost:3000/api/v1/audio/transcriptions
Headers:
  Authorization: Bearer <API_KEY>
  Content-Type: multipart/form-data
Form field:
  file: <audio blob>, type phải khớp định dạng thật (ví dụ audio/webm hoặc audio/wav — field "type" trong multipart RẤT QUAN TRỌNG, nhiều người bị lỗi vì thiếu đúng type)
Response: { "text": "..." }
```

### 2. Text-to-Speech (TTS)
```
POST http://localhost:3000/api/v1/audio/speech
Headers:
  Authorization: Bearer <API_KEY>
  Content-Type: application/json
Body: { "input": "<text cần đọc>" }
Response: audio file (binary, thường mp3/wav) — nhận về dạng blob để play
```

### 3. Kiểm tra config trước (để biết engine nào đang chạy)
```
GET http://localhost:3000/api/audio/config
```
→ Chạy lệnh này TRƯỚC để xác nhận STT/TTS engine hiện tại là gì (Whisper local, Web API, hay khác). Nếu kết quả cho thấy admin đang để STT/TTS = "Web API" (xử lý phía browser, KHÔNG gọi backend) thì 2 API trên sẽ không hoạt động — agent phải báo lại cho tôi để tôi vào Admin Settings → Audio đổi STT Engine = Whisper (Local) và TTS Engine = 1 engine có server-side (không chọn Web API) trước khi tiếp tục.

## Các bước triển khai theo thứ tự

### Bước 1 — Verify trước khi code
- Gọi `GET /api/audio/config`, in kết quả ra, xác nhận với tôi engine đang dùng là gì trước khi code tiếp.

### Bước 2 — Voice Input (ghi âm + STT)
- Dùng Web API `MediaRecorder` để ghi âm khi user nhấn giữ/click nút mic (UI đã có sẵn nút mic, giờ nối logic thật vào).
- Khi dừng ghi âm: lấy audio blob → gửi tới `/api/v1/audio/transcriptions` đúng format multipart ở trên.
- Nhận text trả về → tự động điền vào input box → tự động trigger gửi luôn (không cần user bấm gửi thêm lần nữa) — hoặc hỏi tôi nếu agent thấy nên giữ bước xác nhận trước khi gửi.
- Xử lý trạng thái UI: avatar đổi animation khi đang ghi âm ("đang nghe") khác với khi đang gửi/chờ AI ("đang nghĩ").

### Bước 3 — Voice Output (TTS + phát audio)
- Sau khi nhận response text từ `/api/chat/completions` (đã có sẵn từ trước), gửi text đó tới `/api/v1/audio/speech`.
- Nhận blob audio → tạo `Audio()` object trong JS → play.
- Avatar đổi sang animation "đang nói" trong lúc audio đang play, quay lại trạng thái nghỉ khi audio kết thúc (lắng nghe event `onended`).

### Bước 4 — Đồng bộ trạng thái Avatar (quan trọng, đây là phần UX cốt lõi)
Avatar phải phản ánh đúng 4 trạng thái rõ ràng, không để lẫn lộn:
1. **Idle** (chờ) — animation nhẹ, tĩnh
2. **Listening** (đang ghi âm user nói) — animation khác, ví dụ pulse theo volume mic thực tế nếu làm được (dùng AnalyserNode của Web Audio API để lấy volume realtime, làm avatar pulse theo độ to nhỏ giọng nói — ưu tiên nếu có thời gian, không bắt buộc ở bước này)
3. **Thinking** (đang chờ API trả lời) — animation loading
4. **Speaking** (đang phát TTS) — animation pulse đồng bộ theo lúc audio đang chạy

### Bước 5 — Xử lý lỗi thực tế cần lường trước
- Mic permission bị từ chối → hiện thông báo rõ, không crash UI.
- STT trả về text rỗng (user nói không rõ/không nói gì) → không gửi request rác lên `/api/chat/completions`, hiện gợi ý "Mình chưa nghe rõ, bạn nói lại nhé".
- TTS lỗi (engine chưa cấu hình đúng) → vẫn hiển thị text trả lời bình thường, không để UI bị treo vì lỗi audio.
- Audio tự động play có thể bị browser chặn (autoplay policy) nếu chưa có user interaction trước đó trong tab — agent cần biết và xử lý (đảm bảo lệnh play() được gọi trong context có user gesture, hoặc xử lý catch lỗi và hiện nút "Bấm để nghe" như fallback).

### Bước 6 — Test end-to-end, checklist xác nhận
- [ ] Nói 1 câu tiếng Việt rõ → đúng text hiện ra → AI trả lời đúng dựa trên RAG collection "test"
- [ ] Câu trả lời được đọc thành giọng, avatar đổi animation đúng lúc đang đọc
- [ ] Avatar quay về trạng thái idle sau khi đọc xong
- [ ] Thử nói câu không rõ nghĩa/im lặng → không bị gửi request rác hay crash
- [ ] Tắt mic giữa lúc ghi âm → không bị treo UI

### Báo cáo lại cho tôi sau khi xong
- Kết quả `GET /api/audio/config` (engine nào đang chạy)
- Demo flow nói → nghe trả lời đã chạy ổn chưa
- Liệt kê rõ phần nào làm được, phần nào (ví dụ pulse theo volume mic thật) chưa làm vì thiếu thời gian — để tôi quyết định có cần làm tiếp không

---

## Lưu ý cho Agent (quan trọng)
- Đây là phần "lõi" của ý tưởng nghiên cứu — ưu tiên code SẠCH, có comment giải thích từng hàm, vì tôi sẽ cần đưa logic này vào báo cáo kỹ thuật sau.
- Nếu gặp lỗi CORS khi gọi `/api/v1/audio/*` từ `localhost:5173`, áp dụng đúng cách đã xử lý ở bước trước (đã có CORS config từ task trước), không tự đổi sang cách khác mà không hỏi tôi.
- Không cần làm model 3D ở bước này — animation avatar 2D/CSS là đủ.
