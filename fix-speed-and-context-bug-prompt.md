# Prompt cho AI Agent: Fix Tốc độ phản hồi (Streaming) + Debug Nội dung trả lời sai ngữ cảnh

> Copy dán cho Claude Code. Đây là 2 lỗi riêng biệt, làm theo đúng thứ tự dưới đây — PHẦN 1 (debug nội dung sai) phải làm TRƯỚC, vì nếu context sai thì có streaming nhanh cũng vô nghĩa.

---

## Bối cảnh

Floating Voice Assistant đang gặp 2 vấn đề khi test trên trang `/admin` (Điểm thi):
1. Khi hỏi 1 câu liên quan tới dòng điểm đang chọn, AI trả lời nội dung hoàn toàn lạc đề (gợi ý "tìm-thay thế text", "công thức toán 9+1=10" — không phải nghiệp vụ sửa điểm).
2. Tốc độ phản hồi rất chậm — phải chờ AI "soạn" xong toàn bộ câu trả lời mới bắt đầu đọc (TTS), tạo cảm giác đơ/lâu.

---

## PHẦN 1 — Debug nội dung trả lời sai ngữ cảnh (LÀM TRƯỚC)

### Bước 1.1 — In ra console TOÀN BỘ prompt thực tế đang gửi lên Open WebUI
Trước khi sửa gì, thêm `console.log()` ngay trước lệnh gọi `/api/chat/completions`, in ra:
- Toàn bộ `messages` array gửi đi (system prompt, context, câu hỏi user)
- Giá trị `currentUIContext` tại thời điểm gửi

Sau đó tôi sẽ tự test lại 1 câu hỏi, đưa agent xem log để cùng xác định lỗi nằm ở đâu trong các khả năng dưới đây.

### Bước 1.2 — Các khả năng cần kiểm tra (agent tự rà theo thứ tự)

1. **Context có được chèn đúng không?** Kiểm tra xem `currentUIContext` lúc gửi request có thực sự chứa đúng dòng điểm đang chọn (Trần Thị B, CS101, điểm 9) hay đang bị `null`/rỗng/sai dữ liệu.
2. **Format prompt có rõ ràng không?** Xem lại đúng câu lệnh hệ thống (system message) có đang HƯỚNG DẪN RÕ model cách dùng context không, hay chỉ nhồi data thô không có chỉ dẫn. Sửa lại system prompt theo hướng:
   ```
   Bạn là trợ lý quản trị thi cử. Khi người dùng nhắc "cái này", "dòng này", "điểm này"...
   hãy hiểu đó là [Ngữ cảnh hệ thống] được cung cấp ngay dưới đây, KHÔNG suy diễn sang nghĩa khác.
   Nếu được yêu cầu sửa điểm, chỉ trả lời xác nhận ngắn gọn, KHÔNG giải thích cách dùng Excel/Find-Replace/công thức toán.
   ```
3. **Model có đang dùng đúng history hội thoại không?** Nếu trước đó trong cùng session có câu hỏi không liên quan (vd: hỏi về "tìm thay thế" ở 1 lượt chat trước), model nhỏ (gemma2:2b) dễ bị "dính" theo history cũ → kiểm tra xem có đang gửi kèm lịch sử chat cũ không cần thiết hay không, nếu có, thử giới hạn lại chỉ gửi 1-2 lượt gần nhất + context UI mới nhất.
4. **Model gemma2:2b có đủ năng lực hiểu instruction phức tạp không?** Đây là model rất nhỏ (2B parameter), khả năng follow instruction phức tạp (kết hợp context + ý định sửa dữ liệu) hạn chế. Nếu sau khi sửa system prompt (bước 2) vẫn bị lạc đề thường xuyên, BÁO LẠI cho tôi — có thể cần đổi sang model lớn hơn đang có trong Ollama (ví dụ gemma2:9b hoặc qwen2.5:7b) để test lại, đây là quyết định tôi cần duyệt vì ảnh hưởng tốc độ/tài nguyên máy.

### Bước 1.3 — Test lại sau khi sửa
- Lặp lại đúng tình huống: chọn dòng điểm Trần Thị B (9 điểm), hỏi "đổi điểm này thành 10", xác nhận AI trả lời đúng nghiệp vụ (xác nhận sửa, không lạc đề).
- Thử thêm 2-3 câu hỏi tương tự với dòng khác để chắc không phải may rủi.

---

## PHẦN 2 — Streaming Response (Fix tốc độ + UX)

### Mục tiêu
Đổi từ luồng hiện tại:
```
[Chờ AI soạn xong 100% text] → [Bắt đầu TTS] → [Phát audio] → [Hiện text]
```
Thành luồng streaming:
```
[AI sinh chữ tới đâu, hiện text ngay tới đó] (giống ChatGPT gõ chữ)
       +
[Cứ xong 1 câu hoàn chỉnh (kết thúc bằng dấu . ! ?) → lập tức gửi câu đó đi TTS → phát ngay]
       +
[Trong lúc audio câu 1 đang phát, câu 2/3 tiếp tục sinh và xếp hàng phát nối tiếp]
```

### Bước 2.1 — Bật streaming ở API call
- Sửa request tới `/api/chat/completions`, thêm `"stream": true` vào body.
- Response sẽ trả về dạng Server-Sent Events (SSE), đọc từng chunk bằng `ReadableStream` + `TextDecoder` (chuẩn fetch streaming trong JS, không cần thư viện thêm).
- Verify: in từng chunk nhận được ra console trước, xác nhận đúng đang nhận text rời rạc theo thời gian thực, không phải nhận 1 lần.

### Bước 2.2 — Cập nhật UI text theo từng chunk (hiện chữ ngay khi nhận, không chờ hết)
- Mỗi chunk nhận được → append ngay vào state hiển thị text trên UI → user thấy chữ "gõ ra" dần, giống hiệu ứng typing.

### Bước 2.3 — Tách câu hoàn chỉnh để đẩy qua TTS theo từng câu (Sentence Chunking)
- Viết 1 buffer text tạm, mỗi khi buffer có chứa dấu kết câu (`.`, `!`, `?`, hoặc xuống dòng) → cắt câu đó ra, gửi ngay qua `/api/v1/audio/speech`, đồng thời tiếp tục buffer phần còn lại cho câu sau.
- Đưa các audio blob nhận về vào 1 **hàng đợi (audio queue)** — phát tuần tự, không đè lên nhau: phát xong câu 1 mới phát câu 2, dù câu 2 có thể đã sinh xong từ trước.
- Avatar "Speaking" animation giữ nguyên suốt khoảng thời gian hàng đợi audio còn đang phát (không chỉ 1 lần TTS).

### Bước 2.4 — Test cụ thể
- [ ] Hỏi 1 câu trả lời dài (3-4 câu) → xác nhận: nghe được audio câu 1 trước khi câu 2-3-4 sinh xong hoàn toàn (không phải chờ hết mới nghe gì).
- [ ] Text hiện trên UI chạy mượt theo kiểu "gõ dần", không bị giật/nhảy cụm lớn.
- [ ] Không có khoảng lặng dài bất thường giữa các câu khi audio chuyển từ câu này sang câu khác.
- [ ] Nếu user bấm hỏi câu mới khi audio cũ còn đang phát → audio cũ phải dừng ngay, không chồng 2 audio cùng lúc.

---

## Lưu ý cho Agent
- PHẦN 1 phải xong và xác nhận nội dung trả lời đúng nghiệp vụ trước khi chuyển sang PHẦN 2 — vì nếu nội dung vẫn sai mà chỉ làm nhanh hơn thì vô nghĩa.
- Việc đổi model (nếu cần ở bước 1.2.4) phải hỏi tôi trước, không tự đổi.
- Giữ nguyên toàn bộ phần Voice in App (UI Context Tracker, Floating Widget) đã làm trước đó — đây là task fix/nâng cấp luồng xử lý phản hồi, không phải viết lại từ đầu.

---

## Báo cáo lại cho tôi sau khi xong
- Nguyên nhân thật của lỗi nội dung sai (tìm được ở bước nào trong 1.2)
- Demo streaming: text hiện dần + audio phát theo từng câu có hoạt động đúng như mô tả không
- Nếu cần đổi model lớn hơn, nêu rõ trade-off tốc độ để tôi quyết định
