# Quy định Tông màu & Hệ thống Theme — DebtTracker v1.2

Tài liệu này quy định bảng màu chính thức cho cả hai giao diện **Sáng (Light)** và **Tối (Dark)** trong `src/index.css`. Định hướng thẩm mỹ là **tối giản, trung tính lạnh (Cool Slate)**, độ tương phản cao, không dùng màu tím AI mặc định.

## 1. Bảng màu Giao diện Sáng (`:root` / `data-theme="light"`)

| Token CSS | Giá trị | Vai trò sử dụng |
| --- | --- | --- |
| `--bg-page` | `#f5f6f8` | Nền trang chính (Alabaster sáng dịu) |
| `--bg-surface` | `#ffffff` | Nền các panel phẳng (Thông số chi tiết, Card timeline) |
| `--bg-subtle` | `#eceef2` | Nền phụ, chip trung tính |
| `--bg-stage` | `#e9edf3` | Nền khu vực `GlassStage` đặt dưới `GlassCard` |
| `--text-primary` | `#0f172a` | Chữ chính, tiêu đề, số liệu quan trọng (tương phản > 12:1) |
| `--text-secondary` | `#475569` | Chữ mô tả, nhãn phụ |
| `--text-muted` | `#64748b` | Chữ chú thích, timestamp, footer |
| `--border-hairline` | `rgba(15, 23, 42, 0.08)` | Đường viền mảnh phân tách panel và dòng bảng |
| `--border-strong` | `rgba(15, 23, 42, 0.14)` | Đường viền khi hover hoặc trục timeline |
| `--grid-line` | `rgba(15, 23, 42, 0.055)` | Lưới kiến trúc mịn phía sau kính Liquid Glass |
| `--accent` | `#0071e3` | Màu nhấn chính duy nhất (kỳ cập nhật, badge đếm, focus ring) |
| `--accent-soft` | `rgba(0, 113, 227, 0.1)` | Nền dịu cho trạng thái khởi tạo / icon tiền gốc |
| `--positive` | `#059669` | Màu ngữ nghĩa tích cực (đã thanh toán, tiến độ trả nợ) |
| `--positive-soft` | `rgba(5, 150, 105, 0.11)` | Nền dịu cho badge `Thanh toán` / `Đã tất toán` |
| `--warning` | `#d97706` | Màu ngữ nghĩa cảnh báo/lãi (tiền lãi cộng dồn) |
| `--warning-soft` | `rgba(217, 119, 6, 0.11)` | Nền dịu cho badge `Cộng lãi` / `Đang trả (>50%)` |
| `--danger` | `#dc2626` | Màu ngữ nghĩa lỗi / cảnh báo theo dõi |
| `--danger-soft` | `rgba(220, 38, 38, 0.11)` | Nền dịu cho trạng thái lỗi / `Đang theo dõi` |

## 2. Bảng màu Giao diện Tối (`[data-theme="dark"]`)

| Token CSS | Giá trị | Vai trò sử dụng |
| --- | --- | --- |
| `--bg-page` | `#0b0d12` | Nền trang chính (Obsidian Slate sâu, không ám tím) |
| `--bg-surface` | `#12151e` | Nền panel phẳng |
| `--bg-subtle` | `#181c28` | Nền phụ |
| `--bg-stage` | `#111520` | Nền khu vực `GlassStage` |
| `--text-primary` | `#f4f4f5` | Chữ chính, tiêu đề, số liệu |
| `--text-secondary` | `#a1a1aa` | Chữ mô tả, nhãn phụ |
| `--text-muted` | `#71717a` | Chữ chú thích, timestamp |
| `--border-hairline` | `rgba(255, 255, 255, 0.08)` | Đường viền mảnh |
| `--border-strong` | `rgba(255, 255, 255, 0.15)` | Đường viền hover / trục timeline |
| `--grid-line` | `rgba(255, 255, 255, 0.055)` | Lưới kiến trúc mịn phía sau kính |
| `--accent` | `#3b82f6` | Màu nhấn chính duy nhất |
| `--accent-soft` | `rgba(59, 130, 246, 0.16)` | Nền dịu cho icon gốc / khởi tạo |
| `--positive` | `#34d399` | Màu ngữ nghĩa tích cực (đã thanh toán) |
| `--positive-soft` | `rgba(52, 211, 153, 0.14)` | Nền dịu cho badge `Thanh toán` |
| `--warning` | `#fbbf24` | Màu ngữ nghĩa lãi phát sinh |
| `--warning-soft` | `rgba(251, 191, 36, 0.14)` | Nền dịu cho badge `Cộng lãi` |
| `--danger` | `#f87171` | Màu ngữ nghĩa lỗi / cần theo dõi |
| `--danger-soft` | `rgba(248, 113, 113, 0.14)` | Nền dịu cho thông báo lỗi |

## 3. Quy tắc sử dụng màu sắc
1. **Một màu nhấn duy nhất (One Accent Locked):** Chỉ dùng `--accent` (`#0071e3` / `#3b82f6`) cho các điểm nhấn tương tác chính và focus ring. Không tự ý thêm màu nhấn thứ hai (teal, tím, hồng) cho CTA hoặc tab.
2. **Màu ngữ nghĩa tách biệt:** `--positive` chỉ dùng cho tiền đã trả / tiến độ hoàn thành; `--warning` chỉ dùng cho tiền lãi; `--danger` chỉ dùng cho lỗi và trạng thái cần theo dõi.
3. **Một họ xám duy nhất:** Toàn bộ nền và viền sử dụng hệ Cool Slate, không pha trộn xám ấm (warm stone/cream) vào cùng màn hình.
4. **Hỗ trợ WebGL2 Liquid Glass:** Biến `--glass-surface` luôn trỏ tới `var(--bg-stage)` và `color-scheme` trên `<html>` luôn cập nhật đồng bộ `light` / `dark` để engine `liquid-glass` chọn đúng độ mờ và viền sáng/tối.
5. **Typography:**
   - Font chính: `Inter` (`--font-sans`).
   - Font số liệu & mã: `JetBrains Mono` (`--font-mono`) kết hợp `font-variant-numeric: tabular-nums` để các cột tiền tệ thẳng hàng tuyệt đối.
6. **Favicon (`public/favicon.svg`):** Nền `#0F172A`, cung tiến độ chuyển sắc `#38BDF8 -> #10B981`, thanh sổ cái `#F8FAFC` & `#34D399`.
