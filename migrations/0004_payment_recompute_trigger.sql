-- 0004_payment_recompute_trigger.sql
-- Tự động cập nhật "order".paid_amount + payment_status sau mỗi INSERT/DELETE payment.
-- Mục đích: app KHÔNG cần gọi thêm UPDATE để recompute → tiết kiệm 1 round-trip / mutation.
DROP TRIGGER IF EXISTS payment_after_insert;
CREATE TRIGGER payment_after_insert
AFTER INSERT ON payment
BEGIN
  UPDATE "order" SET
    paid_amount = COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = NEW.order_id), 0),
    payment_status = CASE
      WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = NEW.order_id), 0) >= total_amount
           AND total_amount > 0 THEN 'PAID'
      WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = NEW.order_id), 0) > 0 THEN 'PARTIAL'
      WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = NEW.order_id), 0) < 0 THEN 'REFUNDED'
      ELSE 'UNPAID'
    END,
    updated_at = datetime('now')
  WHERE id = NEW.order_id;
END;

DROP TRIGGER IF EXISTS payment_after_delete;
CREATE TRIGGER payment_after_delete
AFTER DELETE ON payment
BEGIN
  UPDATE "order" SET
    paid_amount = COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = OLD.order_id), 0),
    payment_status = CASE
      WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = OLD.order_id), 0) >= total_amount
           AND total_amount > 0 THEN 'PAID'
      WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = OLD.order_id), 0) > 0 THEN 'PARTIAL'
      WHEN COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = OLD.order_id), 0) < 0 THEN 'REFUNDED'
      ELSE 'UNPAID'
    END,
    updated_at = datetime('now')
  WHERE id = OLD.order_id;
END;
