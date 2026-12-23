# Quy chuẩn SQLite và Cloudflare D1

- D1 dùng SQLite; migration phải tương thích SQLite, không dùng cú pháp PostgreSQL/MySQL.
- Mọi bảng phải có khóa chính rõ ràng; khóa ID dạng `TEXT` được ưu tiên cho dữ liệu phân tán.
- Số tiền lưu bằng `INTEGER` theo đơn vị nhỏ nhất, không lưu tiền dưới dạng `REAL`.
- Thời gian lưu dạng `TEXT` ISO 8601 UTC và thống nhất hậu tố `_at`.
- Dùng `NOT NULL`, `CHECK`, `UNIQUE` và `FOREIGN KEY` khi đó là bất biến nghiệp vụ.
- Tạo index dựa trên truy vấn thực tế; tránh index dư thừa trên cột có ít giá trị.
- Mỗi migration có số thứ tự tăng dần, tên mô tả và không chỉnh sửa sau khi đã chạy production.
- Query phải có tham số bind. Với thao tác ghi nhiều bảng, dùng batch/transaction theo khả năng D1.
- Pagination bắt buộc cho danh sách có thể tăng lớn; ưu tiên cursor dựa trên `updated_at` + `id`.
- Không xóa dữ liệu trực tiếp nếu cần audit; dùng `status`/soft delete theo yêu cầu nghiệp vụ.
- Chạy migration local trước, sau đó mới chạy `wrangler d1 migrations apply quanly-db --remote`.
