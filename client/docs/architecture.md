# Kiến trúc triển khai

## Phạm vi thư mục

- `client/`: React + Vite, giao diện chạy trên Vercel. Client không truy cập D1 trực tiếp.
- `server/`: Hono chạy trên Cloudflare Workers, là lớp API duy nhất được phép truy cập D1.
- `server/migrations/`: migration SQLite/D1, chạy theo thứ tự và không sửa migration đã áp dụng.

## Luồng request

`Browser → Vercel (client) → Cloudflare Worker (Hono API) → D1 (SQLite)`

Client phải đọc URL API từ biến build `VITE_API_BASE_URL`. Không hard-code URL production, token hoặc thông tin D1 vào mã client.

## Nguyên tắc ranh giới

1. UI, state hiển thị và gọi HTTP thuộc `client/src`.
2. Xác thực, kiểm tra input, nghiệp vụ và truy vấn SQL thuộc `server/src`.
3. Không import mã server vào client và không dùng D1 binding trong Vercel.
4. Mọi thay đổi schema phải có migration mới và được kiểm tra local trước khi deploy.
5. `client/other_code/data_no.json` và `client/other_code/quan_li_lai.py` là dữ liệu/thuật toán legacy được giữ để đối chiếu; dữ liệu vận hành mới đi qua API và D1.
