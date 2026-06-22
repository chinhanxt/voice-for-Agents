# Prompt cho AI Agent: Build giao diện mới, kết nối Open WebUI làm backend

> Copy toàn bộ nội dung dưới đây, dán vào Claude Code (hoặc agent đang dùng).

---

## Yêu cầu cho Agent

Giúp tôi build 1 web app mới, đóng vai trò **frontend riêng**, gọi vào **Open WebUI đang chạy local** (qua API) để lấy câu trả lời AI — không sửa gì trong source code Open WebUI. Giải thích từng bước bằng tiếng Việt, kiểm tra kết quả trước khi qua bước tiếp.

### Mục tiêu của bản đầu tiên (MVP, có thể xấu, nhưng phải CHẠY được)
Web app mới có UI tối giản, gồm:
- **1 khu vực trung tâm** hiển thị hình ảnh/avatar AI (tạm dùng ảnh tĩnh hoặc hình tròn placeholder, sau này sẽ thay bằng model 3D — không cần làm 3D ngay).
- **1 khung chat/voice phía dưới** để người dùng gõ chữ hoặc nói.
- Gửi tin nhắn → gọi API của Open WebUI → nhận câu trả lời → hiển thị lên UI (text trước, voice playback sau nếu kịp).

### Tech stack đề xuất (agent có thể đổi nếu thấy hợp lý hơn, nhưng giải thích lý do)
- Frontend: React + Vite + Tailwind (đơn giản, dễ mở rộng sau)
- Không cần backend riêng ở bước này — gọi trực tiếp Open WebUI API từ frontend qua fetch, dùng API key.

### Các bước cần thực hiện

1. **Lấy API key từ Open WebUI**
   - Hướng dẫn tôi vào `localhost:3000` → Settings → Account → API Keys → tạo key mới.
   - Lưu key vào file `.env` của project mới (không hardcode trong code).

2. **Xác nhận endpoint hoạt động**
   - Test bằng `curl` gọi `POST http://localhost:3000/api/chat/completions` với API key, kiểm tra nhận được response từ model gemma2:2b.
   - Nếu lỗi, debug trước khi qua bước 3 (kiểm tra CORS, đúng port, đúng format payload).

3. **Khởi tạo project frontend mới**
   - `npm create vite@latest` (React + TypeScript template) trong folder riêng, KHÔNG đụng vào source Open WebUI.
   - Cài Tailwind.

4. **Build UI tối giản 1 trang (`App.tsx`)**
   - Khu vực trung tâm: 1 vòng tròn/avatar placeholder, có animation pulse nhẹ khi AI "đang nói" hoặc "đang nghĩ" (CSS đơn giản, chưa cần 3D).
   - Phía dưới: input text + nút gửi, và 1 nút mic (mic có thể disable tạm, để placeholder cho bước voice sau).
   - Khung hiển thị câu trả lời gần avatar (dạng caption/subtitle, không cần bong bóng chat truyền thống).

5. **Nối logic gọi API**
   - Khi submit: gọi `POST /api/chat/completions` tới Open WebUI với API key, model = `gemma2:2b`, message = nội dung user gõ.
   - Parse response, hiển thị text trả lời lên khu vực caption.
   - Thêm loading state rõ ràng (avatar đổi trạng thái khi đang chờ).

6. **Test end-to-end**
   - Gõ thử 1 câu hỏi liên quan tới knowledge base đã có (ví dụ hỏi về "mã bí mật" đã test RAG trước đó), xác nhận trả lời đúng và hiển thị lên UI mới.

7. **Báo cáo lại**
   - Tóm tắt cấu trúc project đã tạo (cây file chính).
   - Liệt kê các phần CHƯA làm (voice input/output thật, model 3D, admin dashboard) để làm ở bước sau.

### Lưu ý cho Agent
- KHÔNG sửa code trong thư mục Open WebUI gốc.
- Ưu tiên chạy được trước, đẹp sau — UI có thể đơn giản, không cần polish ở bước này.
- Nếu CORS bị chặn khi gọi trực tiếp từ frontend tới Open WebUI, đề xuất giải pháp (proxy nhỏ hoặc cấu hình CORS trong Open WebUI) và giải thích rõ trade-off trước khi tự quyết định.

---

## Sau khi agent làm xong, báo lại cho tôi:
- Link/cách chạy web app mới (ví dụ `npm run dev` ở port nào)
- Đã test gọi API Open WebUI thành công chưa, nếu lỗi thì lỗi gì
- Cấu trúc file project để tôi nắm được
