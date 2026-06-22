# Prompt cho AI Agent: Cài Open WebUI + Ollama + Gemma

> Copy toàn bộ nội dung dưới đây, dán vào Claude Code (hoặc agent tương tự) trong terminal/project folder của bạn.

---

## Yêu cầu cho Agent

Hãy giúp tôi cài đặt và chạy hệ thống AI local sau trên máy của tôi, **giải thích từng bước bằng tiếng Việt** trước khi chạy lệnh, kiểm tra kết quả sau mỗi bước rồi mới qua bước tiếp:

### Mục tiêu
Chạy được: Open WebUI (UI chat) + Ollama (model server local) + model Gemma, có RAG và voice (STT/TTS) sẵn sàng dùng.

### Các bước cần thực hiện

1. **Kiểm tra môi trường**
   - Kiểm tra Docker và Docker Compose đã cài chưa (`docker --version`, `docker compose version`).
   - Nếu chưa có, hướng dẫn cài Docker Desktop (hoặc Docker Engine nếu Linux) trước khi tiếp tục.
   - Kiểm tra RAM máy (>=8GB tối thiểu, 16GB+ khuyến nghị để chạy Gemma mượt).

2. **Tạo file `docker-compose.yaml`** chạy 2 service:
   - `ollama` (image: `ollama/ollama`, mount volume riêng, expose port 11434)
   - `open-webui` (image: `ghcr.io/open-webui/open-webui:main`, expose port 3000, set `OLLAMA_BASE_URL=http://ollama:11434`, mount volume data riêng)
   - Đảm bảo 2 service nằm trong cùng 1 network để gọi nhau qua tên service.

3. **Chạy `docker compose up -d`**, kiểm tra cả 2 container đã `Up` bằng `docker ps`.

4. **Pull model Gemma vào Ollama**
   - Chạy lệnh exec vào container ollama: `docker exec -it ollama ollama pull gemma3` (nếu lỗi, thử `gemma2` hoặc bản nhẹ hơn tùy RAM).
   - Pull thêm model embedding cho RAG: `docker exec -it ollama ollama pull nomic-embed-text`.

5. **Truy cập Open WebUI**
   - Mở `http://localhost:3000`, tạo tài khoản admin đầu tiên.
   - Vào Settings → Connections, xác nhận Ollama đã kết nối và thấy model Gemma trong danh sách.

6. **Cấu hình RAG (Knowledge Base)**
   - Vào Settings → Documents/RAG, chọn embedding model = `nomic-embed-text`.
   - Vào Workspace → Knowledge → New Collection, hướng dẫn tôi cách upload thử 1 file mẫu (PDF/txt) để test RAG.

7. **Cấu hình Voice (STT/TTS)**
   - Vào Settings → Audio.
   - STT: chọn Whisper (local, không cần API key).
   - TTS: chọn WebAPI (browser built-in, không cần API key) để test nhanh trước, ghi chú lại cách đổi sang Azure/ElevenLabs/Coqui sau nếu cần chất lượng cao hơn.
   - Xác nhận icon microphone xuất hiện trong khung chat.

8. **Test end-to-end**
   - Hỏi thử 1 câu bằng giọng nói liên quan đến tài liệu đã upload ở bước 6, xác nhận agent trả lời đúng nội dung từ RAG.

### Lưu ý cho Agent
- Nếu máy không có GPU, ghi chú rõ tốc độ sẽ chậm hơn, gợi ý dùng model nhẹ (gemma2:2b) để test trước.
- Nếu máy dùng Apple Silicon (M-series), không chạy Ollama trong Docker — hướng dẫn cài Ollama native trên macOS thay vì container, vì Docker trên Mac chưa hỗ trợ GPU passthrough.
- Sau khi xong, tóm tắt lại toàn bộ cấu trúc hệ thống đã chạy (sơ đồ ngắn) và các port/URL quan trọng để tôi ghi vào tài liệu dự án.

---

## Sau khi agent làm xong, báo lại cho tôi:
- Link Open WebUI
- Model đang chạy trong Ollama
- Cách test RAG + Voice đã thành công hay chưa, nếu lỗi thì lỗi gì
