# Hợp đồng API

## Quy ước

- Prefix: `/api`.
- JSON UTF-8; ngày giờ dùng ISO 8601 UTC.
- Thành công: `{ "data": ... }`.
- Lỗi: `{ "error": { "code": "SOME_CODE", "message": "Thông báo tiếng Việt" } }`.
- Không đổi tên/xóa field đã public trong cùng version. Thay đổi breaking phải tạo version `/api/v2`.

## Endpoint ban đầu

### `GET /api/health`

Kiểm tra Worker đang hoạt động.

### `POST /api/auth/login`

Đăng nhập bằng email/mật khẩu và tạo session cookie HTTP-only.

### `GET /api/me`

Trả thông tin usr đang đăng nhập.

### `GET /api/summary`

Trả tổng cần thu, tổng cần trả, tổng kết ròng và số lượng khoản nợ.

### `GET /api/contacts`, `POST /api/contacts`, `PATCH /api/contacts/:id`
Đọc, thêm và cập nhật thông tin danh bạ của usr hiện tại. `PATCH` chỉ tác động tới danh bạ thuộc tài khoản đang đăng nhập và hỗ trợ cập nhật từng phần; `name` không được để trống nếu truyền, còn `phone`, `email` và `note` có thể được đặt về `null` hoặc chuỗi rỗng để xóa giá trị.

### `GET /api/debts`, `POST /api/debts`, `PATCH /api/debts/:id`

Đọc, thêm và cập nhật khoản nợ. Dữ liệu tiền tệ trả về dạng số nguyên đơn vị nhỏ nhất (VND không có phần thập phân), tránh lỗi làm tròn số thực ở client.

### `GET /api/debts/:id/payments`, `POST /api/debts/:id/payments`

Đọc lịch sử và ghi nhận một lần thanh toán. Server tự tính `remaining_amount`, `progress_percent` và chuyển trạng thái sang `partial`/`settled`.

Response mẫu:

```json
{
  "data": [
    {
      "id": "debt_01",
      "title": "Khoản nợ cá nhân",
      "principal_amount": 10000000,
      "interest_rate": 0.5,
      "status": "active",
      "created_at": "2026-12-23T00:00:00Z",
      "updated_at": "2026-12-23T00:00:00Z"
    }
  ]
}
```
