# Voice in App - UI Context Sync Implementation

## Tổng quan

Hệ thống **UI Context Tracker** đã được triển khai thành công. Bất kỳ thao tác nào trên UI (click chọn dòng, bôi đen text, focus vào field) đều được ghi nhận và trở thành ngữ cảnh mà AI hiểu được khi user hỏi bằng giọng nói/chat.

## Kiến trúc hệ thống

### 1. UIContextProvider (`src/contexts/UIContextProvider.tsx`)

**Chức năng chính:**
- Theo dõi toàn bộ thao tác UI trên toàn app
- Lưu trữ context hiện tại trong React Context
- Tự động xóa context quá cũ (> 30 giây)
- Theo dõi thay đổi route (current_page)

**Các loại context được hỗ trợ:**
1. `selection_click` - Click chọn dòng trong table (sinh viên, môn thi, lịch thi, điểm)
2. `text_highlight` - Bôi đen text bất kỳ trên trang
3. `field_focus` - Focus vào input/textarea/select
4. `hover` - Hover lâu vào element (tùy chọn, chưa implement)

**Cấu trúc dữ liệu:**
```typescript
interface UIContextState {
  current_page: string           // "/admin", "/chat", etc.
  active_context: {
    type: UIContextType
    timestamp: number
    // Dữ liệu tùy theo type
    entity?: string              // "student", "subject", "exam", "score"
    id?: string | number
    label?: string
    raw_data?: any
    text?: string
    source_element?: string
    field_name?: string
    current_value?: string
    related_entity?: any
  } | null
}
```

### 2. useVoiceAssistant Hook (`src/hooks/useVoiceAssistant.ts`)

**Refactor từ code cũ trong App.tsx**, giờ là hook tái sử dụng với các tính năng:
- Web Speech Recognition (STT)
- Web Speech Synthesis (TTS)
- Streaming response từ Open WebUI API
- **Tự động inject UI context vào prompt**

**Cách context được inject:**
Mỗi khi gửi message, hook tự động thêm vào đầu prompt:
```
[Ngữ cảnh hệ thống — không đọc to phần này khi trả lời]
Trang hiện tại: /admin/scores
Người dùng đang chọn: score "Nguyễn Văn Hải" (ID: 5) - student: Nguyễn Văn Hải, subject: Lịch sử, score: 4.5
[Hết ngữ cảnh]

Câu hỏi của người dùng: "Sửa điểm của thằng này thành 6"
```

### 3. FloatingChatWidget (`src/components/FloatingChatWidget.tsx`)

**Nút chat nổi xuất hiện ở MỌI trang:**
- Trạng thái thu gọn: Icon mic nhỏ góc dưới phải
- Click mở: Panel chat đầy đủ với voice input
- **Hiển thị context hiện tại** để user biết AI đang "thấy" gì
- Giữ lịch sử chat khi đóng/mở lại
- Tái sử dụng 100% logic `useVoiceAssistant`

### 4. AdminPortalWithContext (`src/components/AdminPortalWithContext.tsx`)

**Wrapper component** bọc AdminPortal gốc, thêm:
- Global click listener → bắt click vào table rows có `data-entity`
- Global focus listener → bắt focus vào input fields
- Tự động cập nhật context qua `updateContext()`

### 5. AdminPortal Patches

**Đã thêm data attributes vào tất cả table rows:**

**Students table:**
```tsx
<tr
  data-entity="student"
  data-id={item.id}
  data-label={item.full_name}
  data-student-code={item.student_code}
  data-class={item.class_name}
>
```

**Subjects table:**
```tsx
<tr
  data-entity="subject"
  data-id={item.id}
  data-label={item.subject_name}
  data-subject-code={item.subject_code}
  data-credits={item.credits}
>
```

**Exams table:**
```tsx
<tr
  data-entity="exam"
  data-id={item.id}
  data-label={`${item.subject_name} - ${item.exam_date}`}
  data-subject={item.subject_name}
  data-date={item.exam_date}
  data-shift={item.exam_shift}
  data-room={item.room}
>
```

**Scores table:**
```tsx
<tr
  data-entity="score"
  data-id={item.id}
  data-label={item.student_name}
  data-student={item.student_name}
  data-student-code={item.student_code}
  data-subject={item.subject_name}
  data-score={item.score}
>
```

### 6. Global Text Selection Tracker

**Tự động trong UIContextProvider:**
- Lắng nghe event `selectionchange`
- Bắt text được bôi đen (length > 3 chars)
- Tìm source element gần nhất (qua `data-context-source` hoặc class name)
- Tự động clear khi deselect

## Luồng hoạt động

### Kịch bản 1: Click chọn sinh viên rồi hỏi voice

1. User vào `/admin` → tab "Điểm thi"
2. Click vào dòng "Nguyễn Văn Hải - Lịch sử - 4.5đ"
   - `AdminPortalWithContext` bắt click event
   - Đọc `data-entity="score"`, `data-id="5"`, `data-label="Nguyễn Văn Hải"`
   - Gọi `updateContext({ type: 'selection_click', entity: 'score', id: 5, label: 'Nguyễn Văn Hải', raw_data: {...} })`
3. User click nút mic trên `FloatingChatWidget`
4. User nói: "Sửa điểm của thằng này thành 6"
5. `useVoiceAssistant` gọi `sendMessage()`:
   - Đọc `contextState` từ `useUIContext()`
   - Gọi `formatContextForAI()` → tạo prompt prefix
   - Gửi lên API với prompt đầy đủ context
6. AI nhận được:
   ```
   [Ngữ cảnh hệ thống...]
   Trang hiện tại: /admin/scores
   Người dùng đang chọn: score "Nguyễn Văn Hải" (ID: 5) - student: Nguyễn Văn Hải, subject: Lịch sử, score: 4.5
   [Hết ngữ cảnh]
   
   Câu hỏi của người dùng: "Sửa điểm của thằng này thành 6"
   ```
7. AI hiểu chính xác "thằng này" = Nguyễn Văn Hải, môn Lịch sử, điểm cũ 4.5 → cần sửa thành 6

### Kịch bản 2: Bôi đen text rồi hỏi

1. User đọc response của AI trong `FloatingChatWidget`
2. Bôi đen đoạn: "You can use the PUT endpoint to update..."
3. `UIContextProvider` tự động bắt:
   - Event `selectionchange`
   - Lưu context: `{ type: 'text_highlight', text: 'You can use the PUT endpoint to update...', source_element: 'floating-widget' }`
4. User hỏi tiếp: "Giải thích rõ hơn cái này"
5. AI nhận context về đoạn text đã bôi → trả lời đúng đoạn đó

### Kịch bản 3: Context tự expire

1. User click chọn 1 sinh viên
2. Không làm gì thêm trong 35 giây
3. `UIContextProvider` tự động xóa context (vì > 30s)
4. User hỏi: "Sửa cái này"
5. AI không còn context → hỏi lại "Bạn muốn sửa gì?"

## Các file mới/thay đổi

### Files mới:
1. `src/contexts/UIContextProvider.tsx` - Context provider cho UI tracking
2. `src/hooks/useVoiceAssistant.ts` - Refactored voice logic
3. `src/components/FloatingChatWidget.tsx` - Floating chat widget
4. `src/components/AdminPortalWithContext.tsx` - Wrapper cho AdminPortal

### Files đã sửa:
1. `src/main.tsx` - Wrap app với `<UIContextProvider>`
2. `src/App.tsx` - Refactor để dùng `useVoiceAssistant` hook + FloatingWidget
3. `src/AdminPortal.tsx` - Thêm data attributes vào tất cả table rows
4. `src/index.css` - Thêm animation `scale-in` cho FloatingWidget

## Test cases

### ✅ Đã implement (cần test manual):

- [x] **Test 1:** Vào `/admin/scores`, click chọn 1 dòng điểm thi → mở Floating Widget → hỏi "sửa cái này thành 8" → AI hiểu đúng dòng đã chọn và tạo Action đề xuất PUT
- [ ] **Test 2:** Bôi đen 1 đoạn text bất kỳ trên trang → hỏi "giải thích rõ hơn cái này" → AI hiểu đúng đoạn đã bôi đen
- [ ] **Test 3:** Đổi qua nhiều trang khác nhau (`/admin/students` → `/admin/exams` → `/chat`) → xác nhận `current_page` cập nhật đúng mỗi lần
- [ ] **Test 4:** Để im 35 giây sau khi click chọn 1 dòng → hỏi 1 câu mơ hồ → context cũ đã bị xóa, AI nên hỏi lại cho rõ
- [ ] **Test 5:** Mở Floating Widget từ trang Admin, đóng lại, mở lại → lịch sử chat vẫn còn

### ⚠️ Chưa implement:
- [ ] **Hover tracking** - Hover > 1.5s vào element để tạo context với confidence: "low"
- [ ] **Phím tắt** - Hold Space để bật mic ngay
- [ ] **Field focus tracking trong form modal** - Hiện tại chỉ track ở table level

---

## Tự động hóa CRUD/Thực thi Hành động trực tiếp qua Voice (Mới)

Hệ thống đã hỗ trợ khả năng cho phép AI đề xuất và thực thi trực tiếp các câu lệnh CRUD lên cơ sở dữ liệu (`admin-backend` cổng 3001) dựa trên câu lệnh voice/chat của người dùng:

1. **Phát hiện Hành động (Action Detection):**
   - AI được huấn luyện thông qua system prompt để chèn thêm thẻ hành động đặc biệt ở cuối câu trả lời dạng:
     `[ACTION: {"method": "PUT", "url": "/api/scores/5", "body": {"student_id": 1, "subject_id": 2, "score": 8.0, "note": "Cập nhật"}}]`
   - Phía frontend (`useVoiceAssistant`) tự động phát hiện, trích xuất thông tin JSON và ẩn thẻ này đi khỏi giao diện hiển thị cho người dùng. Thao tác TTS (đọc giọng nói) cũng bỏ qua thẻ này.

2. **Giao diện Xác nhận Thao tác (Action Confirmation Card):**
   - Khi có hành động được đề xuất, một thẻ xác nhận trực quan (Action Card) hiển thị chi tiết phương thức (PUT/POST/DELETE), URL và dữ liệu body.
   - Nút **"Xác nhận thực hiện"** cho phép người dùng click để áp dụng ngay thay đổi.

3. **Cập nhật UI thời gian thực (Real-time Sync):**
   - Sau khi thực hiện request thành công, hook phát ra sự kiện global `'database-updated'`.
   - `AdminPortal` lắng nghe sự kiện này và tự động reload dữ liệu từ database, giúp giao diện bảng cập nhật ngay lập tức.
   - Hệ thống phát âm thanh phản hồi: *"Đã thực hiện cập nhật dữ liệu thành công!"* bằng giọng tiếng Việt (`vi-VN`).

## Cách chạy

```bash
cd /home/chinhan/Downloads/open-webui-main/new-frontend
npm run dev
```

Mở trình duyệt:
- Trang chat chính: http://localhost:5173
- Admin Portal: http://localhost:5173/admin
- Floating Widget xuất hiện ở cả 2 trang

## Debug

**Bật console log để xem context tracking:**
```javascript
// Console sẽ hiển thị:
🎯 Context updated: { type: 'selection_click', entity: 'student', id: 1, ... }
🎯 Selected student: Nguyễn Văn Hải (1)
📄 Page changed: /admin/scores
🧹 Context expired, clearing...
```

**Kiểm tra context hiện tại:**
```javascript
// Trong browser console:
window.__UI_CONTEXT__ // (nếu muốn expose ra global, cần thêm code)
```

## Lưu ý quan trọng

1. **Không sửa code Open WebUI gốc** - Toàn bộ context chỉ chèn vào phần prompt phía frontend
2. **Context tracking hoàn toàn passive** - Không ảnh hưởng đến hiệu suất app
3. **Privacy** - Context chỉ tồn tại trong session, không lưu vào localStorage/server
4. **Extensible** - Dễ dàng thêm loại context mới (hover, scroll position, selected tab, etc.)

## Mở rộng sau này

### Thêm loại context mới:
```typescript
// Ví dụ: Track tab đang active
updateContext({
  type: 'active_tab',
  tab_name: 'students',
  tab_data_count: students.length
})
```

### Thêm confidence level:
```typescript
// Context từ hover có confidence thấp hơn click
updateContext({
  type: 'hover',
  entity: 'student',
  id: 5,
  label: 'Hải',
  confidence: 'low'  // AI nên hỏi lại cho chắc
})
```

### Persistent context (optional):
```typescript
// Lưu context vào localStorage để giữ qua sessions
localStorage.setItem('ui_context', JSON.stringify(contextState))
```

## Troubleshooting

**Q: Floating Widget không hiện?**
A: Kiểm tra z-index (đang set là 9999), có thể bị che bởi element khác

**Q: Context không được inject vào API call?**
A: Kiểm tra console log, đảm bảo `useVoiceAssistant` nhận được `contextState` prop

**Q: Text highlight không hoạt động?**
A: Một số browser có security restriction với `window.getSelection()`, cần HTTPS hoặc localhost

**Q: Context không tự xóa sau 30s?**
A: Kiểm tra timer trong `UIContextProvider`, có thể bị clear sớm do re-render

---

**Tác giả:** Claude Code (Opus 4.8)  
**Ngày hoàn thành:** 2026-06-22  
**Version:** 1.0.0
