# Plan: Lớp Speaker & Emotion Embedding (Voice Vector Layer)

> Trạng thái: CHƯA LÀM — để dành sau khi STT/TTS cơ bản (Layer 1+2) chạy ổn.
> Đây là phần nâng cấp, biến framework AVL từ "chuyển giọng nói thành chữ" thành "hiểu cả AI đang nói chuyện với ai và đang ở trạng thái nào".

---

## 1. Vấn đề đang giải quyết

Luồng hiện tại: `Audio → Whisper (STT) → Text → Gemma`

Bị mất hoàn toàn:
- **Ai đang nói** (không phân biệt được user A và user B nếu chỉ dựa vào text)
- **Trạng thái/cảm xúc lúc nói** (lo lắng, gấp gáp, bình thường — text giống nhau nhưng sắc thái khác nhau)

→ Đây là giới hạn chung của mọi hệ thống voice-to-LLM hiện tại (kể cả Open WebUI gốc), không riêng gì bạn.

## 2. Mục tiêu của module này

Thêm 1 nhánh xử lý song song với STT, trích xuất **vector đặc trưng giọng nói**, dùng cho 2 việc:

| Mục đích | Tên kỹ thuật | Output |
|---|---|---|
| Nhận diện người nói (không cần đăng nhập) | Speaker Embedding | Vector 192-512 chiều, so khớp với DB user đã biết |
| Nhận diện cảm xúc/sắc thái | Emotion/Prosody Embedding | Label hoặc vector cảm xúc (lo lắng, bình thường, gấp gáp...) |

## 3. Kiến trúc đề xuất

```
                    ┌──────────────┐
                    │  Audio Input  │
                    └──────┬───────┘
                           │ (gửi song song tới 2 nhánh)
              ┌────────────┼────────────┐
              ▼                         ▼
      ┌───────────────┐        ┌──────────────────┐
      │ Whisper (STT)  │        │ Voice Embedding    │
      │ → Text          │        │ Model (chạy riêng) │
      └───────┬───────┘        └─────────┬──────────┘
              │                          │
              │              ┌───────────┴────────────┐
              │              ▼                         ▼
              │     Speaker Vector              Emotion Label/Vector
              │     (so khớp DB)                 (vd: "lo_lắng": 0.7)
              │              │                         │
              └──────────────┴─────────────┬───────────┘
                                            ▼
                          Gộp thành "Enriched Prompt"
                          ví dụ:
                          [user_id: sv_A, lần trước hỏi: ngành CNTT]
                          [trạng thái: có vẻ lo lắng]
                          Nội dung: "Tôi cần nộp hồ sơ trước hạn không?"
                                            │
                                            ▼
                                  Gửi vào Gemma (qua Open WebUI API)
```

**Quan trọng:** Open WebUI/Gemma không cần biết gì về module này — toàn bộ xử lý nằm ở lớp middleware riêng của bạn (giữa frontend và Open WebUI), đúng nguyên tắc "không sửa pipeline gốc".

## 4. Model/thư viện đề xuất (không cần build từ đầu)

### Speaker Embedding
- **Resemblyzer** (Python, nhẹ, dễ dùng nhất để bắt đầu) — encode audio thành vector 256-chiều, so sánh cosine similarity với vector đã lưu.
- **SpeechBrain ECAPA-TDNN** — chính xác hơn Resemblyzer, nhưng nặng hơn, cần GPU để nhanh.
- Lưu trữ: chỉ cần 1 vector DB đơn giản (hoặc thậm chí file JSON nếu số người dùng ít) — không cần Pinecone/Weaviate phức tạp ở quy mô demo.

### Emotion/Prosody Embedding
- **wav2vec2 fine-tuned for emotion** (model có sẵn trên HuggingFace, ví dụ `audeering/wav2vec2-large-robust-12-ft-emotion-msp-dim`) — output: arousal/valence/dominance (3 chiều, không cần train lại).
- Hoặc đơn giản hơn để demo nhanh: dùng **openSMILE** trích xuất feature thô (pitch variance, speech rate) rồi rule-based phân loại (nhanh, không cần model nặng, đủ cho proof-of-concept).

## 5. Lộ trình triển khai (sau khi Layer 1+2 voice cơ bản xong)

1. **PoC nhỏ, tách biệt hoàn toàn** — viết 1 script Python độc lập test Resemblyzer: ghi 2 đoạn audio (1 của bạn, 1 của người khác), xác nhận encode ra vector và so sánh similarity đúng là 2 người khác nhau.
2. **Tích hợp vào middleware** — thêm endpoint riêng trong backend nhỏ của bạn (không phải Open WebUI), nhận audio → trả về `{speaker_id, emotion_label}`.
3. **Enrichment logic** — viết logic gộp speaker_id + emotion_label vào prompt trước khi gửi tới Open WebUI API (dạng system message hoặc prefix).
4. **Test A/B** — so sánh câu trả lời của Gemma khi có vs không có enriched context, ghi lại để làm minh chứng trong báo cáo nghiên cứu.
5. **(Tùy chọn, làm sau cùng)** Emotion ảnh hưởng tới Modality Decision Engine — ví dụ: detect "gấp gáp" → AI trả lời ngắn gọn hơn + ưu tiên đọc giọng nói nhanh thay vì hiện text dài.

## 6. Rủi ro/lưu ý cần biết trước

- **Độ chính xác emotion detection từ giọng nói nói chung còn thấp** (~60-70% ngay cả với model tốt) — không nên dùng để đưa ra quyết định quan trọng, chỉ nên dùng để **điều chỉnh tông/độ dài câu trả lời**, không dùng để chẩn đoán hay quyết định nghiệp vụ.
- Resemblyzer/SpeechBrain được train chủ yếu trên giọng tiếng Anh — độ chính xác với giọng Việt cần test thực tế trước khi tin tưởng hoàn toàn, có thể cần fine-tune nhẹ.
- Đây là module **tăng thêm độ phức tạp hệ thống** — nên làm sau khi pipeline voice cơ bản (STT/TTS) đã chạy ổn định, tránh debug 2 vấn đề cùng lúc.

## 7. Giá trị cho đề tài nghiên cứu

Đây là phần giúp framework AVL có **đóng góp khoa học rõ ràng hơn nữa**: không chỉ "lớp trung gian chuyển modality" mà còn "lớp trung gian giữ lại thông tin paralinguistic bị mất trong pipeline voice-to-LLM truyền thống" — đây là 1 câu rất "kêu" để viết trong abstract/đề cương sau này.
