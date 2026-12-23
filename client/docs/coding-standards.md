# Quy chuẩn viết file

## Chung

- Tên file React component dùng `PascalCase.tsx`; hook dùng `useSomething.ts`; module tiện ích dùng `camelCase.ts`.
- TypeScript bật `strict`; không dùng `any` để né lỗi kiểu. Ưu tiên `unknown` và type guard.
- Mỗi module có một trách nhiệm chính. Không đặt truy vấn database, fetch API và JSX vào cùng một file.
- Tên biến/hàm mô tả rõ ý nghĩa; không dùng viết tắt không phổ biến.
- Comment chỉ giải thích lý do hoặc ràng buộc; không lặp lại điều code đã thể hiện.
- Không đưa secret, token, D1 ID hoặc dữ liệu cá nhân vào Git.

## Client (`client/src`)

- Component hiển thị không gọi D1; dùng một API client có kiểu trả về rõ ràng.
- Chuẩn hóa loading, empty, error và success cho mọi request.
- Giữ các quy chuẩn UI, theme và motion trong `ui-guidelines.md`, `theme.md` và `motion-and-polish.md`.
- Dùng `fetch` với `AbortController` khi request phụ thuộc vòng đời component.
- Không lưu dữ liệu nhạy cảm trong `localStorage`; chỉ lưu preference không nhạy cảm như theme.

## Server (`server/src`)

- Route chỉ điều phối; validation và truy vấn nên tách thành module khi nghiệp vụ tăng.
- Luôn bind SQL bằng tham số (`.bind(...)`), không nối chuỗi input người dùng vào SQL.
- Response lỗi theo dạng `{ "error": { "code": string, "message": string } }`.
- Không trả stack trace, secret hoặc thông tin SQL nội bộ về client.
- CORS chỉ cho phép origin Vercel đã cấu hình khi lên production; không dùng `*` cho API có dữ liệu riêng tư.
