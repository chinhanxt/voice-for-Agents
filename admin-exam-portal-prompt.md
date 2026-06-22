# Prompt cho AI Agent: Xây giao diện Admin quản trị thi (Exam Portal)

> Copy nội dung dưới đây dán cho Claude Code. Đây là bước XÂY NỀN DỮ LIỆU/NGHIỆP VỤ, làm trước khi quay lại 2 việc voice (Lễ tân + đồng bộ UI context).

---

## Bối cảnh

Tôi đã có 1 frontend (React + Vite, chạy port 5173) hiện đang là giao diện voice chat trỏ về Open WebUI. Giờ cần **thêm 1 phần Admin riêng** trong cùng project này, để quản lý dữ liệu nghiệp vụ thi cử — đây sẽ là nguồn dữ liệu thật để sau này AI Chatbot (Thầy Giáo Text) tra cứu trả lời, thay vì chỉ dùng file RAG tĩnh như hiện tại.

**Giữ nguyên phần giao diện voice chat đã có** — không xóa, chỉ thêm route mới cho Admin, có thể chuyển qua lại bằng menu/nav đơn giản.

## Mục tiêu

Xây 1 trang Admin quản trị thi với **nghiệp vụ cơ bản nhất** (CRUD đơn giản), dữ liệu lưu tạm vào SQLite hoặc JSON file (chưa cần DB phức tạp), đủ để demo và để AI sau này query vào.

## Phạm vi nghiệp vụ (tối giản, đủ dùng)

### 1. Quản lý Sinh viên
- Trường: Mã SV, Họ tên, Lớp, Email
- CRUD: Thêm, Sửa, Xóa, Xem danh sách (table đơn giản)

### 2. Quản lý Môn thi
- Trường: Mã môn, Tên môn, Số tín chỉ
- CRUD cơ bản

### 3. Quản lý Lịch thi (Exam Schedule)
- Trường: Môn thi (chọn từ danh sách môn), Ngày thi, Ca thi (Sáng/Chiều/Tối), Phòng thi
- CRUD cơ bản
- Validate đơn giản: không cho 2 lịch thi trùng phòng + trùng ca + trùng ngày

### 4. Quản lý Điểm thi
- Trường: Sinh viên (chọn từ danh sách), Môn thi (chọn từ danh sách), Điểm số (0-10), Ghi chú (ví dụ lý do rớt, có thể để trống)
- CRUD cơ bản
- Hiển thị danh sách điểm có thể filter theo Sinh viên hoặc Môn thi

### 5. Dashboard tổng quan (trang chủ Admin)
- Vài số liệu tổng: tổng số sinh viên, tổng số môn, số lịch thi sắp tới, điểm trung bình toàn trường (tính đơn giản)

## Yêu cầu kỹ thuật

- **Backend nhỏ riêng** (Node/Express hoặc FastAPI — agent chọn cái nào nhanh hơn để setup, giải thích lý do): expose REST API CRUD cho 4 bảng trên (`/api/students`, `/api/subjects`, `/api/exams`, `/api/scores`).
- **Database**: dùng SQLite, đơn giản, không cần cấu hình server riêng. Tạo file schema rõ ràng.
- **Frontend Admin**: thêm route `/admin` trong project React hiện tại, dùng table + form đơn giản (không cần đẹp, ưu tiên chức năng chạy đúng). Có thể dùng thư viện đơn giản (vd: react-table hoặc tự viết table thường) — agent tự chọn, không cần phức tạp.
- **Tách biệt rõ:** Admin app này là dữ liệu RIÊNG của bạn (không phải Open WebUI Knowledge collection) — vì đây là bước chuẩn bị để sau này việc "Thầy Giáo Text" sẽ query trực tiếp vào DB này (qua function calling) thay vì chỉ đọc file RAG tĩnh. Chưa cần nối AI vào DB này ở bước này — chỉ cần Admin CRUD chạy được trước.

## Các bước thực hiện

1. Setup backend mới (folder riêng, ví dụ `admin-backend/`), khởi tạo SQLite DB với 4 bảng trên, viết migration/schema rõ ràng.
2. Viết REST API CRUD cho từng bảng, test bằng curl/Postman xác nhận hoạt động trước khi đụng vào frontend.
3. Thêm route `/admin` vào frontend hiện tại, build 4 trang quản lý (Sinh viên, Môn thi, Lịch thi, Điểm thi) + 1 trang Dashboard.
4. Mỗi trang quản lý: bảng hiển thị data + nút Thêm/Sửa/Xóa, form popup hoặc trang riêng để nhập liệu.
5. Thêm vài dữ liệu mẫu (seed data) — ví dụ 5 sinh viên, 3 môn, vài lịch thi, vài điểm — để có cái demo ngay, không phải nhập tay từ đầu.
6. Test toàn bộ luồng CRUD trên cả 4 module, xác nhận không lỗi.

## Lưu ý cho Agent

- Ưu tiên CHẠY ĐƯỢC và ĐƠN GIẢN, không cần UI đẹp ở bước này — đây là nền dữ liệu nghiệp vụ, không phải sản phẩm cuối.
- Không cần auth/login phức tạp ở bước này (1 trang admin mở, không cần phân quyền) — ghi chú lại để làm sau nếu cần.
- Không động vào phần code voice chat đã có trước đó.
- Sau khi xong, liệt kê rõ: cấu trúc DB (tên bảng, cột), danh sách API endpoint đã có, đường dẫn truy cập `/admin`.

---

## Báo cáo lại cho tôi sau khi xong
- Cấu trúc database (bảng + cột)
- Danh sách API endpoint
- Link truy cập trang Admin (`/admin`)
- Xác nhận seed data đã có để demo ngay
