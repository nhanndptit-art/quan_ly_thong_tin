# Quy trình triển khai

## Client lên Vercel

1. Import repository vào Vercel.
2. Đặt Root Directory là `client`.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Đặt `VITE_API_BASE_URL` trỏ tới URL Cloudflare Worker.

## Server lên Cloudflare Workers

1. Tạo D1 database tên `quanly-db` và điền `database_id` thật vào `server/wrangler.toml` (hoặc dùng cấu hình môi trường tương đương).
2. Cài dependency trong `server/` và chạy `npm run typecheck`.
3. Chạy migration local, kiểm tra API, rồi chạy migration remote.
4. Deploy bằng `npm run deploy` trong `server/`.
5. Đặt `CORS_ORIGIN` trong Worker chỉ nhận domain Vercel chính thức; khi chạy local có thể dùng `http://localhost:5173`.

## Checklist phát hành

- `client`: `npm run build` pass.
- `server`: `npm run typecheck` pass.
- `GET /api/health` trả `ok: true`.
- Migration đã được áp dụng đúng môi trường.
- Không có secret hoặc D1 ID thật trong Git.
- Kiểm tra mobile/desktop và trạng thái loading/error/empty của client.
