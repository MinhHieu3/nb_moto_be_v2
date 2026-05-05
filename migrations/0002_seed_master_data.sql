-- 0002_seed_master_data.sql — Seed master data
INSERT OR IGNORE INTO rental_status (id, status, label) VALUES
  (1, 'BOOKED',    'Đã đặt'),
  (2, 'RENTING',   'Đang thuê'),
  (3, 'RETURNED',  'Đã trả'),
  (4, 'CANCELLED', 'Đã huỷ'),
  (5, 'OVERDUE',   'Quá hạn');

INSERT OR IGNORE INTO rental_type (id, name, label, unit_hours) VALUES
  (1, 'HOURLY', 'Theo giờ', 1),
  (2, 'DAILY',  'Theo ngày', 24);

INSERT OR IGNORE INTO location (id, name, address, phone) VALUES
  (1, 'Chi nhánh Trung tâm', 'Số 1 Đường ABC, Quận XYZ', '0900000000');
