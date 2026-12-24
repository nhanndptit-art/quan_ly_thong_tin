# Yêu cầu dự án — Quanly

## Mục tiêu

Quanly là ứng dụng cá nhân để quản lý danh bạ và công nợ:

- Người khác nợ usr (`owed_to_user`).
- Usr nợ người khác (`owed_by_user`).
- Ghi nhận nhiều lần thanh toán, tự tính tiến độ, số dư còn lại và trạng thái hoàn thành.
- Tổng kết ròng = tổng cần thu - tổng cần trả.

## Phạm vi client

Client React + Vite nằm trong `client/`, deploy trên Vercel. UI phải tuân thủ `theme.md`, `ui-guidelines.md` và `motion-and-polish.md`. Component Liquid Glass lõi trong `src/components/liquid-glass/` không được viết lại.

Client bắt buộc:

- Đăng nhập bằng email + mật khẩu.
- Hiển thị tên usr hiện tại.
- Dashboard: cần thu, cần trả, tổng kết ròng, số khoản nợ và khoản cần xử lý.
- Thêm, xem và chỉnh sửa danh bạ.
- Thêm khoản nợ theo hai chiều, số tiền VND, hạn thanh toán và ghi chú.
- Ghi nhận nhiều lần thanh toán và hiển thị thanh tiến độ.
- Trang lịch sử thanh toán.
- Xử lý loading, empty, error và success.

## Phạm vi server

Server Hono chạy trên Cloudflare Workers, dữ liệu trong Cloudflare D1 (SQLite). Client không truy cập D1 trực tiếp.

API chính: `/api/auth/login`, `/api/me`, `/api/summary`, `/api/contacts`, `/api/debts`, `/api/debts/:id/payments`.

## Schema dữ liệu

- `users`: tài khoản, email, password hash, tên hiển thị và thông tin hồ sơ.
- `sessions`: session token hash và thời hạn.
- `contacts`: danh bạ riêng của usr, không liên kết tài khoản usr khác.
- `debts`: chiều khoản nợ, tiêu đề, số tiền, hạn, trạng thái và ghi chú.
- `payments`: ledger nhiều lần thanh toán theo từng khoản nợ.

Tiền lưu bằng `INTEGER` theo VND; thời gian dùng ISO 8601 UTC; SQL luôn dùng bind parameters.

## Legacy cần bảo toàn

- `other_code/quan_li_lai.py` không được xóa.
- `other_code/data_no.json` được giữ để đối chiếu dữ liệu cũ, không dùng làm nguồn vận hành chính.

## Seed kiểm thử

Migration `0003_seed_test1.sql` tạo usr `test1` (`test1@example.com` / `Test1234!` chỉ dành cho local) với 4 danh bạ, 4 khoản nợ và dữ liệu thanh toán mẫu.

## Kiểm tra trước khi triển khai

- `client`: `npm run build` pass.
- `server`: `npm run typecheck` pass.
- Chạy migration local trước migration remote.
- Kiểm tra login, thêm contact, thêm debt, payment partial và settled.
- Không commit `database_id` thật, secret hoặc password production.
