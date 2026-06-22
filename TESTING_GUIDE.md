# Quick Testing Guide - Voice in App Context Sync

## Chuẩn bị

1. **Start backend services:**
```bash
# Terminal 1: Admin backend
cd admin-backend
npm start  # Port 3001

# Terminal 2: Open WebUI
# (Phải chạy Open WebUI trước - port 3000)

# Terminal 3: Frontend
cd new-frontend
npm run dev  # Port 5173
```

2. **Mở trình duyệt:** http://localhost:5173

## Test Sequence

### Test 1: Click Selection Context ✅
**Mục tiêu:** Verify AI hiểu context khi click chọn dòng

**Các bước:**
1. Vào http://localhost:5173/admin
2. Click tab "Điểm thi" (Scores)
3. Click vào **BẤT KỲ dòng nào** trong bảng điểm
4. Quan sát console log: `🎯 Selected score: [Tên SV] ([ID])`
5. Click nút **Floating Chat Widget** (góc dưới phải - icon mic xanh)
6. Widget mở ra → Xem phần header màu vàng hiển thị context: "Đang chọn: [Tên SV]..."
7. Click nút mic TRONG widget (hoặc gõ text)
8. Nói/gõ: **"Sửa điểm của thằng này thành 8"**
9. Kiểm tra response của AI:
   - ✅ AI phải hiểu đúng sinh viên nào (theo dòng đã click)
   - ✅ AI phải hiểu môn học nào
   - ✅ AI phải biết điểm hiện tại là bao nhiêu
   - ✅ AI đề xuất cách sửa (gọi API PUT `/api/scores/{id}`)

**Expected console output:**
```
🎯 Context updated: { type: 'selection_click', entity: 'score', id: X, label: '...', ... }
🎯 Selected score: Nguyễn Văn Hải (5)
📤 Sending message: Sửa điểm của thằng này thành 8
```

**Expected AI prompt (internal):**
```
[Ngữ cảnh hệ thống — không đọc to phần này khi trả lời]
Trang hiện tại: /admin
Người dùng đang chọn: score "Nguyễn Văn Hải" (ID: 5) - student: Nguyễn Văn Hải, subject: Lịch sử, score: 4.5
[Hết ngữ cảnh]

Câu hỏi của người dùng: "Sửa điểm của thằng này thành 8"
```

---

### Test 2: Text Highlight Context ✅
**Mục tiêu:** Verify AI hiểu text được bôi đen

**Các bước:**
1. Vẫn ở trang `/admin` với Floating Widget mở
2. Hỏi AI bất kỳ câu nào (ví dụ: "Làm sao để thêm sinh viên mới?")
3. Đợi AI trả lời (có markdown response)
4. **Bôi đen** (drag-select) 1 đoạn text trong response của AI (ít nhất 4 ký tự)
5. Quan sát console: `🎯 Context updated: { type: 'text_highlight', text: '...', ... }`
6. Quan sát header widget: Context display thay đổi → `Text đã bôi: "..."`
7. Hỏi tiếp: **"Giải thích rõ hơn cái này"** hoặc **"Dịch sang tiếng Việt đoạn này"**
8. AI phải trả lời về đúng đoạn text đã bôi đen

**Expected behavior:**
- ✅ Context update ngay khi bôi đen (không cần click thêm)
- ✅ Hiển thị text preview trong header (truncate nếu dài)
- ✅ AI reference đúng đoạn text trong response

---

### Test 3: Route Tracking ✅
**Mục tiêu:** Verify `current_page` được track đúng

**Các bước:**
1. Mở console, filter log `📄 Page changed`
2. Click giữa các tabs: Dashboard → Students → Subjects → Exams → Scores
3. Mỗi lần đổi tab, **KHÔNG** có `📄 Page changed` (vì vẫn trong `/admin`)
4. Click nút "← BACK TO CHAT" (hoặc navigate ra ngoài `/admin`)
5. Quan sát console: `📄 Page changed: /`
6. Click "ADMIN PORTAL"
7. Quan sát console: `📄 Page changed: /admin`

**Expected:**
- ✅ Route change được bắt chính xác
- ✅ `contextState.current_page` update đồng bộ

---

### Test 4: Context Expiry (30s timeout) ✅
**Mục tiêu:** Verify context tự xóa sau 30 giây không tương tác

**Các bước:**
1. Click chọn 1 dòng bất kỳ trong bảng Scores
2. Quan sát context được set: `🎯 Context updated: ...`
3. **ĐỢI 35 GIÂY** không click, không bôi đen, không làm gì
4. Sau 30s, quan sát console: `🧹 Context expired, clearing...`
5. Mở Floating Widget → header **KHÔNG** hiển thị context nào
6. Hỏi câu mơ hồ: **"Sửa cái này thành 9"**
7. AI phải hỏi lại: "Bạn muốn sửa gì?" hoặc "Cần thêm thông tin"

**Expected:**
- ✅ Context tự động clear sau 30s
- ✅ AI không dùng context cũ đã expire
- ✅ User thấy rõ không còn context (header trống)

---

### Test 5: Widget Persistence ✅
**Mục tiêu:** Verify lịch sử chat không mất khi đóng/mở widget

**Các bước:**
1. Mở Floating Widget
2. Hỏi AI 2-3 câu liên tiếp (gõ text, không cần voice)
3. Click nút **X** đóng widget → widget thu gọn về icon nhỏ
4. Click icon mic để mở lại widget
5. Kiểm tra: Lịch sử chat **VẪN CÒN** (3 câu hỏi + 3 responses)
6. Đóng lại, refresh trang (F5)
7. Mở widget → lịch sử **BỊ MẤT** (expected, vì không persist vào storage)

**Expected:**
- ✅ Lịch sử chat giữ trong session (đóng/mở widget)
- ✅ Lịch sử mất sau refresh (không lưu localStorage - by design)

---

### Test 6: Multiple Entity Types ✅
**Mục tiêu:** Verify context tracking cho tất cả entity types

**Các bước:**
1. Tab "Sinh viên" → click 1 dòng → hỏi AI "Sửa email của sinh viên này"
   - ✅ AI phải biết đang nói về sinh viên nào
2. Tab "Môn học" → click 1 dòng → hỏi "Tăng số tín chỉ môn này lên 4"
   - ✅ AI phải biết môn học nào
3. Tab "Lịch thi" → click 1 dòng → hỏi "Đổi phòng thi này sang P201"
   - ✅ AI phải biết lịch thi nào (môn + ngày)
4. Tab "Điểm thi" → click 1 dòng → hỏi "Điểm này hợp lệ không?"
   - ✅ AI phải biết sinh viên + môn + điểm hiện tại

---

### Test 7: Context Override ✅
**Mục tiêu:** Verify context mới override context cũ

**Các bước:**
1. Click dòng sinh viên A
2. Context: `student A`
3. Ngay sau đó click dòng sinh viên B (KHÔNG đợi)
4. Context phải thay đổi: `student B`
5. Hỏi AI: "Thông tin sinh viên này"
6. AI phải trả lời về sinh viên B (context mới nhất)

**Expected:**
- ✅ Context mới nhất luôn thắng
- ✅ Timestamp được update mỗi lần

---

## Common Issues & Debug

### Issue 1: Console log không hiện
**Check:**
```javascript
// Mở browser console
// Filter: "🎯" hoặc "Context"
```

### Issue 2: Widget không mở
**Check:**
- Xem có lỗi trong console không
- F12 → Elements → tìm `class="fixed bottom-6 right-6"`
- Kiểm tra z-index

### Issue 3: AI không hiểu context
**Check console log prompt:**
```javascript
// Log trong useVoiceAssistant.ts line ~180
console.log('📤 Request messages:', requestMessages)
```
Phải thấy `[Ngữ cảnh hệ thống...]` ở đầu user message

### Issue 4: Text highlight không hoạt động
**Check:**
- Chỉ work với text có thể select được (không phải trong input/button)
- Text phải > 3 ký tự
- Event `selectionchange` có thể bị browser block ở HTTP (cần HTTPS hoặc localhost)

### Issue 5: Build fails
```bash
cd new-frontend
rm -rf node_modules package-lock.json
npm install
npm run build
```

---

## Expected Console Output (Happy Path)

```
📄 Page changed: /admin
🎯 Context updated: { type: 'selection_click', entity: 'score', id: 5, label: 'Nguyễn Văn Hải', ... }
🎯 Selected score: Nguyễn Văn Hải (5)
📤 Sending message: Sửa điểm của thằng này thành 8
🎤 Started listening...
✅ Recognized: Sửa điểm của thằng này thành 8
✅ AI response received: To update the score for student Nguyễn Văn Hải...
🔊 Starting TTS...
🛑 TTS finished, back to idle
```

---

## Quick Smoke Test (1 phút)

```bash
# 1. Start services
cd new-frontend && npm run dev

# 2. Browser: http://localhost:5173/admin
# 3. Click bất kỳ dòng nào
# 4. Click floating widget (góc dưới phải)
# 5. Gõ: "Sửa cái này"
# 6. Xem AI response có mention đúng item đã click không

# ✅ Pass nếu AI biết đang nói về item nào
# ❌ Fail nếu AI hỏi lại "Sửa cái gì?"
```

---

**Tác giả:** Claude Code  
**Version:** 1.0.0  
**Last updated:** 2026-06-22
