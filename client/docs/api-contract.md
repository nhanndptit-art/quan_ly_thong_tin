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

### `GET /api/debts`

Trả danh sách khoản nợ đã được sắp xếp theo `updated_at` mới nhất. Dữ liệu tiền tệ trả về dạng số nguyên đơn vị nhỏ nhất (VND không có phần thập phân), tránh lỗi làm tròn số thực ở client.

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
