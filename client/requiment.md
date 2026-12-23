# Tài liệu Yêu cầu & Hướng dẫn Dự án — DebtTracker

## 1. Thông tin phiên bản & nhánh phát triển
- **Tên dự án:** DebtTracker (Theo dõi khoản nợ)
- **Phiên bản hiện tại:** `v1.2`
- **Nhánh Git:** `ver-1.2` (tách từ `main`)
- **Chế độ hoạt động:** Read-Only (chỉ đọc dữ liệu từ `data_no.json`)
- **Favicon:** `public/favicon.svg` (biểu tượng vòng tiến độ trả nợ và thanh sổ cái tài chính)

## 2. Stack công nghệ & Thư viện bắt buộc
| Thành phần | Phiên bản / Ghi chú |
| --- | --- |
| Runtime / Bundler | Vite `^8.2.1` |
| UI Framework | React `^19.2.8` + React DOM `^19.2.8` |
| Styling | Tailwind CSS `^4.3.3` (`@tailwindcss/vite`) |
| Ngôn ngữ | TypeScript `^5.8.3` (strict mode, path alias `@/* -> ./src/*`) |
| Liquid Glass UI | `src/components/liquid-glass/` (bản sao nguyên gốc, WebGL2) |
| Behavior Primitives | `@ui-sdk/core@0.1.0-beta.13` & `@ui-sdk/react@0.1.0-beta.13` (giữ đúng version đồng bộ) |
| Icon System | `@hugeicons/react` + `@hugeicons/core-free-icons` |

## 3. Hợp đồng dữ liệu & Các file bất khả xâm phạm
Tuyệt đối **không chỉnh sửa, di chuyển hoặc ghi đè** hai file sau trong mọi thay đổi frontend:
1. `data_no.json` — Nguồn dữ liệu JSON gốc tại thư mục root (`tien_goc`, `tien_lai`, `lich_su`, `thang_cap_nhat_cuoi`).
2. `other_code/quan_li_lai.py` — Script Python quản lý thuật toán tính lãi (`0.5%/tháng` trên gốc hiện tại) và cập nhật `data_no.json`.

> **Cơ chế nạp dữ liệu:** Frontend luôn fetch `./data_no.json?t=<timestamp>` để tránh cache trình duyệt. Plugin `copyDataJson` trong `vite.config.ts` tự động sao chép `data_no.json` vào `dist/data_no.json` khi build production mà không làm thay đổi file gốc.

## 4. Kiến trúc & Tính năng chi tiết (v1.2)

### 4.1. Thanh điều hướng trên cùng (`src/App.tsx`)
- **Thương hiệu:** Hiển thị logo `favicon.svg`, tên `DebtTracker` và nhãn phiên bản `v1.2` (không gắn badge `Live`).
- **Điều hướng chính (`GlassTabs`):** Chuyển đổi giữa 2 màn hình `Tổng quan` và `Lịch sử biến động` (kèm bộ đếm tổng số bản ghi).
- **Cụm tác vụ (`40px` / `size="md"`, khoảng cách tối thiểu `8px`):**
  - Nút **Làm mới** (`GlassButton`): Gọi lại `data_no.json` và hiển thị thông báo kết quả qua `GlassToaster`.
  - Nút **Sáng / Tối** (`GlassButton`): Chuyển đổi giao diện Sáng (`light`) / Tối (`dark`) bằng hiệu ứng sóng `sweepPage` (`src/theme.ts`), lưu lựa chọn vào `localStorage` (`debttracker-theme`).

### 4.2. Trang Tổng quan (`src/components/OverviewPage.tsx`)
- **Lọc mốc thời gian (`GlassDropdownMenu`):** Cho phép chọn xem số liệu tại `Hiện tại` hoặc tại bất kỳ mốc tháng nào có trong `lich_su` (`Tháng MM/YYYY`).
- **Khu vực Bento Liquid Glass (`GlassStage` + `GlassCard` + `GlassCounter`):**
  - **Thẻ chính:** Tổng nợ cần thanh toán, vòng tiến độ SVG + thanh tiến độ `% đã trả vào gốc`, số tiền đã giảm gốc và gốc ban đầu.
  - **4 thẻ chỉ số:** `Tiền gốc còn lại`, `Tiền lãi cộng dồn`, `Đã thanh toán`, `Tỷ lệ lãi / gốc` (sử dụng icon Hugeicons và `GlassCounter` cuộn số).
- **Thông số chi tiết & Giải thích (`Plain Panel` + `GlassAccordion`):**
  - Bảng thông số phẳng: Kỳ cập nhật, Số lần biến động, Số lần thanh toán, Tổng lãi đã cộng trong sổ, Trạng thái (`Đã tất toán` / `Đang trả (>50%)` / `Đang theo dõi`).
  - `GlassAccordion` (`variant="tiles"`): Giải thích cơ cấu khoản nợ và chế độ chỉ đọc.

### 4.3. Trang Lịch sử biến động (`src/components/HistoryPage.tsx`)
- **Thanh lọc (`40px` / `size="md"`):**
  - **`GlassDropdownMenu` lọc theo tháng:** Tự động trích xuất danh sách tháng từ `lich_su` (mới nhất trước) kèm số bản ghi mỗi tháng và dấu tick trạng thái đang chọn.
  - **`GlassTabs` lọc loại biến động:** `Tất cả`, `Cộng lãi`, `Thanh toán`.
  - **Nút đặt lại (`GlassButton`):** Hiện khi đang áp dụng bộ lọc để xóa nhanh về mặc định.
- **Dải thống kê theo bộ lọc (`GlassStage` + `GlassCard` + `GlassCounter`):** Số bản ghi hiển thị, Tổng lãi cộng, Tổng đã thanh toán.
- **Timeline sổ cái:** Hiển thị theo thứ tự mới nhất trước, gồm mốc thời gian, trục dọc mảnh, nhãn phân loại, tên hành động, số tiền biến động và số dư sau giao dịch (`Gốc sau`, `Lãi sau`, `Tổng sau`).

### 4.4. Xử lý đầy đủ các trạng thái
- **Loading:** Khung thông báo đang tải từ `data_no.json`.
- **Error:** Khung báo lỗi nội tuyến nêu rõ nguyên nhân và cách khắc phục (mở qua web server, kiểm tra `data_no.json`).
- **Empty (khi lọc):** Thông báo không có bản ghi khớp và nút `Xóa bộ lọc`.

## 5. Lệnh vận hành & Kiểm thử
- Chạy môi trường phát triển: `npm run dev`
- Kiểm tra TypeScript & Build production: `npm run build` (`tsc --noEmit && vite build`)
- Xem trước bản build: `npm run preview`

## 6. Tài liệu liên quan
- [theme.md](./theme.md) — Quy định bảng màu Sáng/Tối, typography và token giao diện.
- [ui-guidelines.md](./ui-guidelines.md) — Quy tắc thiết kế UI, Liquid Glass và những lỗi cần tránh.
- [motion-and-polish.md](./motion-and-polish.md) — Quy tắc chuyển động, easing, hiệu năng và kiểm duyệt trước khi phát hành.

## 7. Kiến trúc client - server

Frontend hiện nằm trong thư mục `client/` và được deploy trên Vercel. Backend nằm trong `../server/`, dùng Hono trên Cloudflare Workers và truy cập SQLite thông qua Cloudflare D1.

- [docs/architecture.md](./docs/architecture.md) — Ranh giới module và luồng request.
- [docs/coding-standards.md](./docs/coding-standards.md) — Quy chuẩn viết file TypeScript/React/Hono.
- [docs/api-contract.md](./docs/api-contract.md) — Hợp đồng request/response API.
- [docs/sqlite-d1-rules.md](./docs/sqlite-d1-rules.md) — Quy chuẩn schema, migration và query SQLite/D1.
- [docs/deployment.md](./docs/deployment.md) — Quy trình deploy Vercel + Workers + D1.

Lệnh frontend vẫn chạy trong `client/`: `npm run dev`, `npm run build`, `npm run preview`. Lệnh backend chạy trong `server/`: `npm run dev`, `npm run typecheck`, `npm run db:migrate:local`, `npm run deploy`.
