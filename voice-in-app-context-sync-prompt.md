# Prompt cho AI Agent: "Voice in App" — Đồng bộ Ngữ cảnh UI toàn diện + Chat nổi (Floating Assistant)

> Copy toàn bộ nội dung dán cho Claude Code. Đây là task xây cơ chế lõi: BẤT KỲ thao tác nào trên UI (click, chọn dòng, bôi đen text, focus vào field...) đều phải trở thành "ngữ cảnh" mà AI hiểu được khi user hỏi bằng giọng nói/chat.

---

## Bối cảnh

Project hiện có:
- Frontend React (port 5173): trang chat/voice chính + trang `/admin` (quản lý Sinh viên, Môn thi, Lịch thi, Điểm thi — CRUD, dữ liệu SQLite).
- Voice 2 chiều (STT/TTS) đã chạy qua Open WebUI API.

**Việc cần làm:** Xây 1 cơ chế chung gọi là **UI Context Tracker** — bất kể bạn đang ở trang nào (chat, admin, bảng điểm...), hệ thống luôn biết "user đang chú ý vào cái gì" để AI trả lời đúng ngữ cảnh, không hỏi ngược "cái nào?, cái gì?".

## Mục tiêu cụ thể

### A. UI Context Tracker (lõi kỹ thuật)
Bắt được TẤT CẢ các loại thao tác sau, đổ vào 1 state chung duy nhất `currentUIContext`:

1. **Click chọn dòng/item** (vd: click vào 1 sinh viên trong table Admin)
   - Lưu: `{ type: "selection_click", entity: "student", id: "SV102", label: "Hải", raw_data: {...} }`

2. **Bôi đen (highlight) text bất kỳ trên trang**
   - Dùng `window.getSelection()`, lắng nghe event `selectionchange` hoặc `mouseup`.
   - Lưu: `{ type: "text_highlight", text: "...", source_element: "tên component/trang đang chứa nó" }`

3. **Focus vào 1 ô input/form** (vd: đang gõ vào ô "Điểm số" của 1 dòng điểm thi)
   - Lắng nghe event `focus` trên các input field quan trọng (đặc biệt trong Admin Portal).
   - Lưu: `{ type: "field_focus", field_name: "score", current_value: "...", related_entity: {...} }`

4. **Hover lâu vào 1 phần tử quan trọng** (tùy chọn, làm nếu kịp — không bắt buộc)
   - Nếu user hover > 1.5s vào 1 hàng/card → coi như đang "chú ý" tới nó, ghi nhận tương tự click nhưng độ tin cậy thấp hơn (gắn thêm field `confidence: "low"`).

5. **Đang xem trang nào (route hiện tại)**
   - Luôn lưu kèm `current_page: "/admin/scores"` hay `"/chat"` — để AI biết bối cảnh tổng quát ngay cả khi chưa có selection cụ thể.

**Cấu trúc chung của `currentUIContext`** (luôn là object, có thể có nhiều field cùng lúc nếu hợp lý, ví dụ vừa có `current_page` vừa có `text_highlight`):
```ts
{
  current_page: string,
  active_context: {
    type: "selection_click" | "text_highlight" | "field_focus" | "hover" | null,
    // ...field tương ứng theo type ở trên
    timestamp: number
  } | null
}
```

- **Quy tắc ưu tiên (quan trọng):** Nếu có nhiều tương tác xảy ra, context **mới nhất luôn override context cũ**, NHƯNG context quá cũ (> 30 giây không có tương tác mới) thì tự xóa (set lại `active_context: null`) — tránh AI dùng nhầm ngữ cảnh đã lỗi thời từ rất lâu trước.

### B. Gắn Context vào mọi request gửi lên AI
Mỗi khi gửi tin nhắn/voice query tới `/api/chat/completions` (Open WebUI), agent phải tự động chèn `currentUIContext` vào **đầu prompt** dưới dạng có cấu trúc rõ ràng, ví dụ:
```
[Ngữ cảnh hệ thống — không đọc to phần này khi trả lời]
Trang hiện tại: /admin/scores
Người dùng đang chọn: Sinh viên Hải (SV102), môn Lịch sử, điểm hiện tại 4.5
[Hết ngữ cảnh]

Câu hỏi của người dùng: "Sửa điểm của thằng này thành 6"
```
- Phải dặn rõ trong system prompt rằng phần "Ngữ cảnh hệ thống" là dữ liệu nội bộ, AI dùng để hiểu nhưng KHÔNG đọc to/nhắc lại nguyên văn phần này khi trả lời bằng giọng nói.

### C. Floating Chat/Voice Widget (UX quan trọng — làm cho tiện dùng ở MỌI trang)

Thêm 1 **nút chat nổi (Floating Action Button)** xuất hiện ở MỌI trang trong app (cả trang chat chính và toàn bộ `/admin/*`), không chỉ riêng trang chat:

1. **Vị trí:** Góc dưới phải màn hình, dạng nút tròn nổi (giống avatar nhỏ thu gọn), luôn ở trên cùng (`z-index` cao), không bị che bởi nội dung trang.
2. **Trạng thái thu gọn (mặc định):** Chỉ hiện icon nhỏ (avatar mini hoặc icon mic), không chiếm diện tích.
3. **Khi click/tap vào:** Mở rộng thành 1 panel nhỏ nổi lên (không chuyển trang, không reload) — có ô chat + nút mic, y hệt chức năng ở trang chat chính, dùng lại đúng component/logic voice đã có (KHÔNG viết lại từ đầu, refactor phần logic voice hiện tại thành 1 component/hook tái sử dụng được, dùng chung cho cả trang chat chính và floating widget).
4. **Khi đang ở Admin và mở floating widget:** Phải tự động hiển thị rõ ràng trong UI nhỏ đó context hiện tại đang là gì (ví dụ hiện 1 dòng nhỏ: "Đang chọn: Hải - Lịch sử - 4.5đ") để user biết AI đang "thấy" gì, tránh hỏi mà không rõ AI hiểu đúng không.
5. **Đóng/thu gọn lại:** Click ra ngoài hoặc nút X, thu gọn về icon nhỏ, không mất lịch sử chat (giữ trong state, mở lại vẫn còn).
6. **Phím tắt (tùy chọn, làm nếu kịp):** Nhấn giữ phím cách (Space) hoặc 1 tổ hợp phím để bật mic ngay không cần click — giúp thao tác nhanh hơn.

## Các bước triển khai theo thứ tự

1. **Refactor trước khi thêm mới:** Tách phần logic voice (ghi âm, gọi STT, gọi Gemma, gọi TTS, quản lý trạng thái avatar) đang nằm trong trang chat chính ra thành 1 custom hook/component dùng chung (vd: `useVoiceAssistant()`), để cả trang chat chính và Floating Widget đều gọi chung logic này, không trùng code.

2. **Viết `UIContextProvider`** (React Context) bọc toàn bộ app, expose `currentUIContext` và hàm `updateContext()` để bất kỳ component nào (table Admin, trang chat...) có thể gọi cập nhật.

3. **Implement 3 loại tracker chính trước (click, highlight, route)** — bỏ hover lại sau nếu thiếu thời gian.
   - Trong các trang Admin: thêm `onClick` vào mỗi dòng table gọi `updateContext({ type: "selection_click", ... })`.
   - Toàn cục: 1 listener `selectionchange` gắn ở App root, tự động cập nhật `text_highlight`.
   - Dùng React Router hook để tự cập nhật `current_page` mỗi khi đổi route.

4. **Build Floating Widget component**, tái sử dụng `useVoiceAssistant()` đã refactor ở bước 1, đặt ở App root (hiện ở mọi trang).

5. **Sửa hàm gửi request lên Open WebUI** — chèn `currentUIContext` vào prompt theo format ở mục B, ở CẢ trang chat chính và Floating Widget (vì giờ dùng chung logic rồi nên chỉ cần sửa 1 nơi).

6. **Test các tình huống cụ thể (checklist bắt buộc):**
   - [ ] Vào `/admin/scores`, click chọn 1 dòng điểm thi → mở Floating Widget → hỏi "sửa cái này thành 8" → AI hiểu đúng dòng đã chọn.
   - [ ] Bôi đen 1 đoạn text bất kỳ trên trang (kể cả trong câu trả lời cũ của AI) → hỏi "giải thích rõ hơn cái này" → AI hiểu đúng đoạn đã bôi đen.
   - [ ] Đổi qua nhiều trang khác nhau (`/admin/students` → `/admin/exams` → `/chat`) → xác nhận `current_page` cập nhật đúng mỗi lần.
   - [ ] Để im 35 giây sau khi click chọn 1 dòng, không tương tác gì thêm → hỏi 1 câu mơ hồ → xác nhận context cũ đã bị xóa (AI không dùng nhầm context quá cũ), AI nên hỏi lại cho rõ.
   - [ ] Mở Floating Widget từ trang Admin, đóng lại, mở lại → lịch sử chat vẫn còn.

## Lưu ý quan trọng cho Agent

- Đây là tính năng XUYÊN SUỐT toàn app — ưu tiên thiết kế `UIContextProvider` sạch, dễ mở rộng, vì sau này có thể cần thêm nhiều loại trang/loại context khác.
- KHÔNG sửa code Open WebUI gốc — toàn bộ context chỉ chèn vào phần prompt phía frontend/middleware của bạn.
- Nếu thấy việc refactor voice logic thành hook chung (bước 1) phức tạp hơn dự kiến, BÁO LẠI cho tôi trước khi tự ý đơn giản hóa scope — vì đây là phần nền quan trọng cho mọi bước sau.

---

## Báo cáo lại cho tôi sau khi xong
- Danh sách loại context đã implement được (click/highlight/route/hover...)
- Demo kết quả từng test case trong checklist — cái nào pass, cái nào fail và vì sao
- Cấu trúc code mới (file/component nào được thêm, refactor)
