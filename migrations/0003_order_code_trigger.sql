-- 0003_order_code_trigger.sql
-- Tự động set order_code = 'ORD-<padded id>' sau mỗi INSERT vào "order".
-- Mục đích: app chỉ cần 1 INSERT; bỏ được 1 round-trip UPDATE.
DROP TRIGGER IF EXISTS order_set_code;
CREATE TRIGGER order_set_code
AFTER INSERT ON "order"
WHEN NEW.order_code = 'PENDING'
BEGIN
  UPDATE "order" SET order_code = 'ORD-' || printf('%06d', NEW.id) WHERE id = NEW.id;
END;
