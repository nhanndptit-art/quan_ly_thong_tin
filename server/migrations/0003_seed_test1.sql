INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name)
VALUES ('usr_test1', 'test1', 'test1@example.com', 'sha256:0fadf52a4580cfebb99e61162139af3d3a6403c1d36b83e4962b721d1c8cbd0b', 'Nguyễn Minh Test');

INSERT OR IGNORE INTO contacts (id, owner_user_id, name, phone, email, note)
VALUES
  ('contact_lan', 'usr_test1', 'Trần Thị Lan', '0901000001', 'lan@example.com', 'Bạn học cũ'),
  ('contact_huy', 'usr_test1', 'Lê Quốc Huy', '0901000002', 'huy@example.com', 'Đối tác'),
  ('contact_minh', 'usr_test1', 'Phạm Đức Minh', '0901000003', NULL, 'Bạn thân'),
  ('contact_ngoc', 'usr_test1', 'Đỗ Bảo Ngọc', '0901000004', NULL, 'Người quen');

INSERT OR IGNORE INTO debts (id, owner_user_id, contact_id, direction, title, amount, due_date, status, note)
VALUES
  ('debt_lan', 'usr_test1', 'contact_lan', 'owed_to_user', 'Lan mượn tiền sửa xe', 3500000, '2027-01-15', 'partial', 'Đã nhận một phần'),
  ('debt_huy', 'usr_test1', 'contact_huy', 'owed_to_user', 'Huy ứng chi phí công việc', 1200000, '2027-02-01', 'open', NULL),
  ('debt_minh', 'usr_test1', 'contact_minh', 'owed_by_user', 'Mượn Minh tiền học phí', 5000000, '2027-01-05', 'open', 'Ưu tiên trả trong tháng'),
  ('debt_ngoc', 'usr_test1', 'contact_ngoc', 'owed_by_user', 'Mượn Ngọc tiền mua thiết bị', 800000, '2026-12-20', 'settled', 'Đã hoàn tất');

INSERT OR IGNORE INTO payments (id, debt_id, amount, paid_at, note)
VALUES
  ('payment_lan_1', 'debt_lan', 1000000, '2026-12-10', 'Chuyển khoản lần 1'),
  ('payment_ngoc_1', 'debt_ngoc', 800000, '2026-12-18', 'Đã trả đủ');
