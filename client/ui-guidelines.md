# Quy chuẩn Giao diện & Chống lỗi Thiết kế (UI Guidelines)

Tài liệu này tổng hợp các quy tắc bắt buộc phải tuân theo và những điều cần tránh khi bảo trì hoặc mở rộng **DebtTracker v1.2**, dựa trên bộ chuẩn **Liquid Glass**, **UI Taste**, **Taste Skill V2** và **Frontend Design**.

---

## Phần A: Những quy tắc BẮT BUỘC TUÂN THEO (DOs)

### 1. Quy chuẩn Liquid Glass (`src/components/liquid-glass/`)
- **Không chỉnh sửa file lõi:** Toàn bộ file trong `src/components/liquid-glass/` phải giữ nguyên bản. Chỉ tùy biến qua props (`material`, `size`, `tint`, `blur`, `className`) hoặc biến CSS (`--glass-tint`).
- **Kính trên điều khiển, phẳng trên bảng nội dung:**
  - Dùng kính (`GlassButton`, `GlassTabs`, `GlassDropdownMenu`, `GlassToaster`, `GlassAccordion`) cho các thành phần điều khiển và tương tác.
  - Dùng `GlassCard` cho các thẻ tóm tắt/KPI nhỏ đặt trên `GlassStage` (nơi có lưới kiến trúc và lớp nền để viền kính khúc xạ thật).
  - Các bảng thông số chi tiết, danh sách dài, và card timeline phải là **panel phẳng** (`bg-[var(--bg-surface)]`, viền `--border-hairline`) để chữ luôn sắc nét, dễ đọc.
- **Đồng bộ chiều cao theo hàng (One Height per Row):**
  - Hàng điều khiển chuẩn cao `40px` (`size="md"` cho `GlassButton`, `GlassTabs`, và mặc định `h-10` của `GlassDropdownMenuTrigger`).
  - Hàng lớn cao `48px` (`size="lg"`). Không tự ép `h-*` hay `scale-*` lên control kính.
- **Khoảng cách tối thiểu giữa các nút kính:** Giữ khoảng cách `>= 8px` (`gap-2`) giữa hai `GlassButton` đứng cạnh nhau để hiệu ứng WebGL2 không bị dính chảy vào nhau; nếu là nhóm nút liên quan thì gom vào `GlassButtonGroup`.
- **Không viết fallback thủ công:** Không bọc `if (!webgl)` hay media query tắt component quanh `Glass*`, vì engine đã tự fallback CSS và tự xử lý `prefers-reduced-motion`.

### 2. Bố cục, Typography & Ngôn ngữ (`frontend-design` + `ui-taste`)
- **Hệ thống icon thống nhất:** Chỉ sử dụng bộ icon SVG `@hugeicons/react` + `@hugeicons/core-free-icons`, giữ nét vẽ đồng bộ và luôn có `aria-label` nếu nút chỉ có icon.
- **Số liệu tài chính thẳng hàng:** Mọi số tiền tệ và phần trăm phải dùng `font-mono` kết hợp `tabular-nums` (`font-variant-numeric: tabular-nums`).
- **Hệ thống bo góc nhất quán (Shape Lock):**
  - Nút & Tabs điều khiển: `rounded-full` (mặc định của Liquid Glass).
  - Thẻ `GlassCard` lớn & `GlassStage`: `rounded-3xl` / `rounded-[28px]`.
  - Panel phẳng & Timeline card: `rounded-2xl`.
  - Badge nhỏ: `rounded-full` hoặc `rounded-md`.
- **Độ tương phản & Tiếp cận:**
  - Chữ nội dung đạt tỷ lệ tương phản tối thiểu `4.5:1` trên cả theme Sáng và Tối; tiêu đề lớn tối thiểu `3:1`.
  - Giữ nguyên `:focus-visible` (`2px solid var(--accent)`) cho điều hướng bàn phím.
- **Đầy đủ 4 trạng thái dữ liệu:** Mọi màn hình hoặc bộ lọc phải xử lý đủ: Đang tải (`loading`), Có dữ liệu (`data`), Trống khi lọc (`empty` kèm nút đặt lại), và Lỗi (`error` nêu rõ nguyên nhân & cách khắc phục).
- **Ngôn ngữ giao diện (Copy):** Dùng tiếng Việt tự nhiên, chủ động, đúng ngữ cảnh tài chính (`Làm mới`, `Tổng quan khoản nợ`, `Lịch sử biến động`, `Xóa bộ lọc`), một ý định chỉ dùng một nhãn thống nhất.

---

## Phần B: Những điều TUYỆT ĐỐI TRÁNH (DON'Ts)

1. **Không dùng Emoji làm Icon giao diện:** Cấm đưa emoji (`💳`, `📊`, `🏦`, `⚡`, `💸`, `✅`) vào thanh điều hướng, thẻ KPI hay timeline.
2. **Không dùng phong cách "AI Slop":**
   - Cấm nền tím/chàm phát sáng (`#7c5cfc` glow blobs), gradient cầu vồng lòe loẹt hoặc viền neon.
   - Cấm lặp lại nhãn eyebrow IN HOA (`TỔNG QUAN`, `LỊCH SỬ`) phía trên mọi tiêu đề một cách máy móc.
   - Cấm gắn badge `Live` hay hiệu ứng nhấp nháy cạnh tên `DebtTracker`.
3. **Không bọc `GlassCard` cho toàn trang hoặc danh sách dài:** Không dùng `GlassCard` làm khung sidebar, container chính hay từng item trong timeline dài.
4. **Không tự viết lại shader / `backdrop-filter` giả lập Liquid Glass:** Mọi hiệu ứng kính phải dùng component chính thức từ `src/components/liquid-glass/`.
5. **Không can thiệp dữ liệu & thuật toán:** Không sửa `data_no.json` hoặc `other_code/quan_li_lai.py` từ code frontend hay trong quá trình chỉnh sửa UI.
6. **Không phá vỡ tính đáp ứng (Responsive):** Kiểm tra giao diện không tràn ngang ở cả desktop (`1440px`), tablet (`768px`) và mobile (`390px`), các nút chạm đảm bảo kích thước thao tác thoải mái.
