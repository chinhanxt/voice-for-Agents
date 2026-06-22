## 🇻🇳 ĐÃ ĐỔI SANG TIẾNG VIỆT

### Thay Đổi:
✅ Web Speech Recognition: `en-US` → `vi-VN`
✅ Build thành công

---

## 🎯 TEST LẠI NGAY

1. **Reload trang:** Ctrl+R tại http://localhost:5173

2. **Nhấn MIC** và nói **TIẾNG VIỆT:**

### Thử các câu này:

✅ **"Xin chào"**
✅ **"Bạn là ai"**
✅ **"Mã bí mật là gì"** (sẽ query RAG collection "test")
✅ **"Hôm nay thứ mấy"**
✅ **"Giải thích về machine learning"**

---

## 📊 So Sánh

| Language | "hello" nhận diện | Độ chính xác với giọng Việt |
|----------|------------------|------------------------------|
| ❌ **en-US** | "you" (sai) | Thấp |
| ✅ **vi-VN** | N/A | **Cao hơn nhiều** |

---

## 💡 Tips Để Nhận Diện Tốt Hơn

### 1. Nói rõ ràng, tốc độ vừa phải
❌ "xinchàobạnlàai" (nhanh quá)
✅ "Xin chào, bạn là ai?" (có ngắt câu)

### 2. Môi trường yên tĩnh
❌ Tiếng ồn background
✅ Phòng yên tĩnh, mic gần miệng

### 3. Dùng câu dài hơn
❌ "Hello" (1 từ, dễ nhầm)
✅ "Xin chào, cho tôi biết mã bí mật" (câu dài, context rõ)

---

## 🔧 Nếu Vẫn Nhận Diện Sai

### A. Check Console (F12):
```
Recognized: Xin chào  ← Xem text nó nhận diện được gì
```

### B. Test trên Google:
- Mở: https://www.google.com/intl/en/chrome/demos/speech.html
- Test xem Google Speech API nhận diện giọng bạn thế nào
- Nếu Google cũng nhận sai → Vấn đề là mic/giọng nói/phát âm

### C. Cải thiện độ chính xác:
1. **Dùng mic tốt hơn** (không dùng mic laptop)
2. **Phát âm chuẩn hơn**
3. **Nói chậm, rõ ràng**
4. **Test với câu dài** thay vì từ đơn

---

## 🎊 Checklist Test

- [ ] Reload page (Ctrl+R)
- [ ] Nhấn MIC
- [ ] Nói: **"Xin chào, bạn là ai?"**
- [ ] Xem text hiện trong input
- [ ] AI trả lời bằng tiếng Anh
- [ ] TTS đọc câu trả lời

---

## ⚠️ Lưu Ý

**AI vẫn trả lời tiếng Anh** vì:
- Model gemma2:2b không được train tốt cho tiếng Việt
- System prompt không có chỉ thị trả lời tiếng Việt

Nếu muốn AI trả lời tiếng Việt:
1. Vào Open WebUI → Settings
2. System Prompt: Thêm "Trả lời bằng tiếng Việt"
3. Hoặc thêm vào đầu câu hỏi: "Bằng tiếng Việt: ..."

---

**→ Test ngay và cho tôi biết kết quả!**

Nếu vẫn nhận diện sai, copy console log (F12) cho tôi xem.
