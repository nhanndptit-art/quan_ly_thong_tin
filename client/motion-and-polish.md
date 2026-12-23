# Quy tắc Chuyển động, Tương tác & Kiểm duyệt (Motion & Polish)

Tài liệu này quy định cách sử dụng animation, micro-interaction và quy trình kiểm tra trước khi merge/triển khai cho **DebtTracker v1.2**, áp dụng nguyên lý của **Emil Kowalski**, **UI Taste** và **Taste Skill V2**.

---

## 1. Cổng tần suất chuyển động (The Frequency Gate)
Trước khi thêm bất kỳ animation nào, phải phân loại theo tần suất người dùng gặp phải:

| Tần suất thao tác | Quyết định | Áp dụng trong DebtTracker |
| --- | --- | --- |
| **100+ lần/ngày** (chuyển tab, cuộn, gõ phím) | Không tự thêm animation dư thừa | Chuyển tab dùng `GlassTabs` với `tempo="quick"` |
| **Vài chục lần/ngày** (hover card, chọn dòng lọc) | Vi tương tác cực nhanh (`<= 160ms`) | `.interactive-row` đổi màu viền `160ms` |
| **Thỉnh thoảng** (mở dropdown, toast, accordion) | Chuyển động chuẩn `150–250ms` | `GlassDropdownMenu`, `GlassToaster`, `GlassAccordion` |
| **Hiếm / Chủ đích đặc biệt** (đổi theme Sáng/Tối) | Cho phép hiệu ứng điểm nhấn | `sweepPage` khi nhấn nút đổi giao diện |

> **Nguyên tắc vàng:** Mỗi màn hình chỉ nên có **một điểm nhấn chuyển động rõ rệt**, không để mọi phần tử đồng loạt trượt/nhấp nháy.

## 2. Quy định Easing & Thời lượng
- **Các đường cong chuẩn trong `src/index.css`:**
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` — Dùng cho mọi chuyển động vào/ra (xuất hiện, nhấn nút, dropdown).
  - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` — Dùng cho di chuyển vị trí trên màn hình.
  - `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` — Dùng cho sheet/panel trượt kiểu iOS.
- **Nhịp độ Liquid Glass:** Khởi tạo `setGlassTempo('quick')` tại `src/App.tsx` để mọi popup/menu đạt độ phản hồi nhanh (`200–250ms`).
- **Quy tắc thời lượng:**
  - Phản hồi nhấn nút (`:active`): `100–160ms`, thu nhẹ `scale(0.97)`.
  - Dropdown / Popover / Select: `150–250ms`.
  - Toast (`GlassToaster`): tối đa `400ms`.

## 3. Quy tắc Hiệu năng & Thuộc tính CSS
1. **Chỉ animate `transform` và `opacity`:** Tuyệt đối không animate `width`, `height`, `padding`, `margin` bằng CSS transition thông thường (trừ các spring đã được engine `liquid-glass` tối ưu trên frame riêng).
2. **Không dùng `transition: all`:** Luôn khai báo rõ thuộc tính cần chuyển đổi (ví dụ: `transition: border-color 160ms var(--ease-out), transform 160ms var(--ease-out)`).
3. **Không dùng `ease-in` cho hiệu ứng mở/xuất hiện:** `ease-in` tạo cảm giác trễ phản hồi; luôn dùng `--ease-out`.
4. **Không animate từ `scale(0)`:** Nếu cần phóng vào, bắt đầu tối thiểu từ `scale(0.95)` kết hợp `opacity: 0`.
5. **Cô lập Hover cho thiết bị có chuột:** Bọc hiệu ứng `:hover` sau `@media (hover: hover) and (pointer: fine)` để không gây kẹt hover giả trên màn hình cảm ứng.
6. **Tôn trọng `prefers-reduced-motion: reduce`:** Mọi chuyển động dịch chuyển không gian (`.view-enter`, hiệu ứng đếm, sóng `sweepPage`) phải tự rút gọn về mờ dần (`opacity`) hoặc tắt hoàn toàn khi người dùng bật chế độ giảm chuyển động.

## 4. Những lỗi chuyển động cần tránh
- **Không** thêm hiệu ứng fade-in/slide-up theo scroll (`scroll-reveal`) cho từng dòng trong danh sách Lịch sử biến động.
- **Không** gắn hiệu ứng nghiêng 3D (`tilt`) theo chuột lên thẻ KPI hay card timeline.
- **Không** để nhiều `GlassBadge` chạy chữ cùng lúc trên một màn hình.
- **Không** dùng `requestAnimationFrame` tự chế để chạy song song với `engine.ts` của Liquid Glass.

## 5. Danh sách kiểm tra trước khi triển khai (Pre-Flight Checklist)
Trước khi commit hoặc merge thay đổi UI mới, kiểm tra nhanh 6 mục sau:
- [ ] `npm run build` (`tsc --noEmit && vite build`) pass hoàn toàn không lỗi.
- [ ] Số lượng màu nhấn chính: đúng **1 màu** (`--accent`).
- [ ] Số lượng emoji trong UI chrome: **0**.
- [ ] Kiểm tra cả hai giao diện **Sáng** và **Tối** (độ tương phản chữ, viền kính, dropdown, timeline).
- [ ] Kiểm tra 2 file `data_no.json` và `other_code/quan_li_lai.py` hoàn toàn **không bị thay đổi** trong `git status`.
- [ ] Kiểm tra hiển thị ở cả desktop (`1440px`) và mobile (`390px`), không có thanh cuộn ngang.
