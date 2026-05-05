/**
 * Nạp dữ liệu giả vào D1.
 * Chạy: node scripts/seed-fake.js
 *   --reset  (mặc định BẬT) — xoá hết order/payment/product trước khi nạp.
 *   --keep   — giữ nguyên dữ liệu cũ, chỉ append.
 *
 * Master data (location/rental_status/rental_type) không bị động đến.
 */
import { exec, all, run, first } from '../src/db/d1Client.js';

const ARGS = new Set(process.argv.slice(2));
const KEEP = ARGS.has('--keep');

// ─── 1) Locations ────────────────────────────────────────────
const LOCATIONS = [
  { name: 'Chi nhánh Cầu Giấy',  address: '123 Xuân Thuỷ, Cầu Giấy, Hà Nội',     phone: '0901111111' },
  { name: 'Chi nhánh Đống Đa',   address: '88 Tây Sơn, Đống Đa, Hà Nội',         phone: '0902222222' },
  { name: 'Chi nhánh Quận 1',    address: '45 Nguyễn Thị Minh Khai, Q.1, TP.HCM', phone: '0903333333' },
  { name: 'Chi nhánh Đà Nẵng',   address: '12 Bạch Đằng, Hải Châu, Đà Nẵng',     phone: '0904444444' },
];

// ─── 2) Products (xe) ────────────────────────────────────────
//    Sau khi insert location, ta nhặt id thật để gán.
const PRODUCTS = (locIds) => [
  { name: 'Honda Vision 2024',     category: 'Xe ga', price: 150000, qty: 5, locIdx: 0, image: 'https://picsum.photos/seed/vision/600/400', desc: 'Xe ga, đời 2024, mới' },
  { name: 'Honda Air Blade 160',   category: 'Xe ga', price: 200000, qty: 3, locIdx: 0, image: 'https://picsum.photos/seed/airblade/600/400', desc: 'Xe ga thể thao' },
  { name: 'Yamaha Janus',          category: 'Xe ga', price: 120000, qty: 4, locIdx: 1, image: 'https://picsum.photos/seed/janus/600/400', desc: 'Xe ga cỡ nhỏ, dễ đi' },
  { name: 'Honda Wave RSX',        category: 'Xe số', price: 100000, qty: 6, locIdx: 1, image: 'https://picsum.photos/seed/wave/600/400', desc: 'Xe số tiết kiệm xăng' },
  { name: 'Yamaha Exciter 155',    category: 'Xe côn', price: 250000, qty: 2, locIdx: 2, image: 'https://picsum.photos/seed/exciter/600/400', desc: 'Xe côn tay thể thao' },
  { name: 'Honda Winner X',        category: 'Xe côn', price: 230000, qty: 2, locIdx: 2, image: 'https://picsum.photos/seed/winner/600/400', desc: 'Xe côn tay phổ thông' },
  { name: 'Vespa Sprint 150',      category: 'Xe ga', price: 350000, qty: 1, locIdx: 2, image: 'https://picsum.photos/seed/vespa/600/400', desc: 'Xe Vespa cao cấp' },
  { name: 'Toyota Vios 2023',      category: 'Ô tô',  price: 1500000, qty: 2, locIdx: 3, currency: 'VND', image: 'https://picsum.photos/seed/vios/600/400', desc: 'Sedan 4 chỗ, tự lái' },
].map((p) => ({ ...p, locationId: locIds[p.locIdx] }));

// ─── 3) Customers (đề lặp lại để 1 SĐT có nhiều đơn) ─────────
const CUSTOMERS = [
  { name: 'Nguyễn Văn An',  phone: '0901234567', email: 'an.nguyen@example.com',  cccd: '012345678901', address: 'Hà Nội',     driverLicenseNo: 'A1-001', cccdImageFront: 'https://picsum.photos/seed/cccd1f/400/250', cccdImageBack: 'https://picsum.photos/seed/cccd1b/400/250' },
  { name: 'Trần Thị Bình',  phone: '0902345678', email: 'binh.tran@example.com',  cccd: '012345678902', address: 'Hà Nội',     driverLicenseNo: 'A1-002' },
  { name: 'Lê Hoàng Cường', phone: '0903456789', email: 'cuong.le@example.com',   cccd: '012345678903', address: 'TP.HCM',     driverLicenseNo: 'B2-003' },
  { name: 'Phạm Diệu Linh', phone: '0904567890', email: 'linh.pham@example.com',  cccd: '012345678904', address: 'Đà Nẵng',    driverLicenseNo: 'A1-004' },
];

// ─── 4) Orders ──────────────────────────────────────────────
//    statusId: 1=BOOKED, 2=RENTING, 3=RETURNED, 4=CANCELLED, 5=OVERDUE
//    rentalTypeId: 1=HOURLY, 2=DAILY
//    Mỗi entry tạo: order + (tuỳ kind) payment(s)
function ordersDef(productIds) {
  const today = new Date('2026-05-05T00:00:00Z');
  const dayMs = 86400000;
  const iso = (d) => new Date(d).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return [
    // 1) Đơn ĐÃ ĐẶT, chưa giao xe — còn nợ tiền
    { customerIdx: 0, productIdx: 0, statusId: 1, rentalTypeId: 2,
      pickupAt: iso(today.getTime() + 1*dayMs), returnAt: iso(today.getTime() + 4*dayMs),
      rentalUnits: 3, unitPrice: 150000, depositAmount: 200000,
      payments: [{ amount: 200000, kind: 'DEPOSIT', method: 'CASH', note: 'Cọc khi đặt' }],
      note: 'Khách quen, cho mượn mũ bảo hiểm', vehicleCheck: { vehicleConditionPickup: '', pickupImageUrls: [] } },

    // 2) Đơn ĐANG THUÊ — đã trả 1 phần
    { customerIdx: 1, productIdx: 1, statusId: 2, rentalTypeId: 2,
      pickupAt: iso(today.getTime() - 1*dayMs), returnAt: iso(today.getTime() + 2*dayMs),
      rentalUnits: 3, unitPrice: 200000, depositAmount: 300000,
      payments: [{ amount: 300000, kind: 'DEPOSIT', method: 'BANK_TRANSFER', note: 'Cọc CK' }],
      vehicleCheck: { odometerPickup: 5400, fuelLevelPickup: 70, vehicleConditionPickup: 'Bình thường' } },

    // 3) Đơn ĐÃ TRẢ — đã thu đủ
    { customerIdx: 2, productIdx: 4, statusId: 3, rentalTypeId: 2,
      pickupAt: iso(today.getTime() - 5*dayMs), returnAt: iso(today.getTime() - 2*dayMs),
      actualReturnAt: iso(today.getTime() - 2*dayMs + 2*3600*1000),
      rentalUnits: 3, unitPrice: 250000, depositAmount: 500000,
      extraFeeAmount: 50000, extraFeeNote: 'Trả trễ 2h',
      payments: [
        { amount: 500000, kind: 'DEPOSIT', method: 'CASH', note: 'Cọc khi nhận xe' },
        { amount: 300000, kind: 'PAYMENT', method: 'BANK_TRANSFER', referenceNo: 'FT202604280001', note: 'Trả nốt' },
      ],
      vehicleCheck: { odometerPickup: 8200, odometerReturn: 8520, fuelLevelPickup: 90, fuelLevelReturn: 50, vehicleConditionPickup: 'Tốt', vehicleConditionReturn: 'Tốt, hơi bụi' } },

    // 4) Đơn ĐÃ HUỶ — hoàn cọc
    { customerIdx: 3, productIdx: 6, statusId: 4, rentalTypeId: 2,
      pickupAt: iso(today.getTime() + 3*dayMs), returnAt: iso(today.getTime() + 5*dayMs),
      rentalUnits: 2, unitPrice: 350000, depositAmount: 500000,
      payments: [
        { amount:  500000, kind: 'DEPOSIT', method: 'MOMO', referenceNo: 'MOMO20260501', note: 'Cọc qua Momo' },
        { amount: -500000, kind: 'REFUND',  method: 'MOMO', referenceNo: 'MOMO20260502', note: 'Hoàn cọc do huỷ' },
      ],
      note: 'Khách báo huỷ vì có việc đột xuất' },

    // 5) Đơn THEO GIỜ — đã trả
    { customerIdx: 0, productIdx: 2, statusId: 3, rentalTypeId: 1,
      pickupAt: iso(today.getTime() - 7*dayMs), returnAt: iso(today.getTime() - 7*dayMs + 5*3600*1000),
      actualReturnAt: iso(today.getTime() - 7*dayMs + 5*3600*1000),
      rentalUnits: 5, unitPrice: 30000, depositAmount: 200000,
      payments: [
        { amount: 200000, kind: 'DEPOSIT', method: 'CASH' },
        { amount: 150000, kind: 'PAYMENT', method: 'CASH', note: 'Trả khi nhận lại xe' },
      ] },

    // 6) Đơn QUÁ HẠN
    { customerIdx: 1, productIdx: 3, statusId: 5, rentalTypeId: 2,
      pickupAt: iso(today.getTime() - 4*dayMs), returnAt: iso(today.getTime() - 1*dayMs),
      rentalUnits: 3, unitPrice: 100000, depositAmount: 200000,
      payments: [{ amount: 200000, kind: 'DEPOSIT', method: 'CASH', note: 'Cọc' }],
      note: 'KH hứa trả ngày mai',
      vehicleCheck: { odometerPickup: 12000, fuelLevelPickup: 60 } },
  ].map((o) => ({
    ...o,
    customer: CUSTOMERS[o.customerIdx],
    productId: productIds[o.productIdx],
    locationId: 0, // sẽ set theo product
  }));
}

// ─── Helpers ─────────────────────────────────────────────────
async function wipe() {
  console.log('▶ Wipe order/payment/product...');
  await exec(`DELETE FROM payment`);
  await exec(`DELETE FROM "order"`);
  await exec(`DELETE FROM product`);
  // reset auto-increment để id đẹp 1, 2, 3...
  await exec(`DELETE FROM sqlite_sequence WHERE name IN ('payment', 'order', 'product')`);
}

async function insertLocations() {
  if (!KEEP) {
    await exec(`DELETE FROM location WHERE id > 1`); // giữ chi nhánh seed gốc id=1
    await exec(`UPDATE sqlite_sequence SET seq = 1 WHERE name = 'location'`);
  }
  const ids = [];
  for (const l of LOCATIONS) {
    // dùng location id=1 cho cái đầu (đã seed sẵn), update thông tin
    if (ids.length === 0) {
      await run(`UPDATE location SET name = ?, address = ?, phone = ? WHERE id = 1`, [l.name, l.address, l.phone]);
      ids.push(1);
    } else {
      const r = await run(`INSERT INTO location (name, address, phone) VALUES (?, ?, ?)`, [l.name, l.address, l.phone]);
      ids.push(r.lastRowId);
    }
  }
  console.log(`  ✓ ${ids.length} locations: ids = ${ids.join(', ')}`);
  return ids;
}

async function insertProducts(locIds) {
  const ids = [];
  for (const p of PRODUCTS(locIds)) {
    const r = await run(
      `INSERT INTO product (name, image, category, description, price, currency, quantity, available_qty, location_id, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [p.name, p.image, p.category, p.desc, p.price, p.currency || 'VND', p.qty, p.qty, p.locationId],
    );
    ids.push(r.lastRowId);
  }
  console.log(`  ✓ ${ids.length} products: ids = ${ids.join(', ')}`);
  return ids;
}

async function insertOrders(productIds) {
  const orders = ordersDef(productIds);
  let createdCount = 0;
  for (const o of orders) {
    // Lấy location_id từ product
    const prod = await first(`SELECT location_id, currency FROM product WHERE id = ?`, [o.productId]);
    const subtotal = o.unitPrice * o.rentalUnits;
    const total    = subtotal - 0 + (o.extraFeeAmount || 0);

    // Chỉ HOLD xe nếu trạng thái còn giữ (BOOKED, RENTING, OVERDUE)
    const holds = (o.statusId === 1 || o.statusId === 2 || o.statusId === 5);
    if (holds) {
      const r = await run(
        `UPDATE product SET available_qty = available_qty - 1 WHERE id = ? AND available_qty > 0`,
        [o.productId],
      );
      if (r.changes === 0) {
        console.log(`  ⚠ skip order: hết xe cho product ${o.productId}`);
        continue;
      }
    }

    const ins = await run(
      `INSERT INTO "order" (
        order_code, customer_name, phone, email, cccd, customer_address,
        cccd_image_front, cccd_image_back, driver_license_no, driver_license_image,
        product_id, location_id, rental_status_id, rental_type_id,
        pickup_at, return_at, actual_return_at, rental_units,
        currency, unit_price, subtotal_amount, discount_amount, extra_fee_amount, extra_fee_note,
        deposit_amount, total_amount, payment_method,
        odometer_pickup, fuel_level_pickup, vehicle_condition_pickup, pickup_image_urls,
        odometer_return, fuel_level_return, vehicle_condition_return, return_image_urls,
        note, created_by
      ) VALUES (
        'PENDING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )`,
      [
        o.customer.name, o.customer.phone, o.customer.email ?? null, o.customer.cccd, o.customer.address ?? null,
        o.customer.cccdImageFront ?? null, o.customer.cccdImageBack ?? null,
        o.customer.driverLicenseNo ?? null, o.customer.driverLicenseImage ?? null,
        o.productId, prod.location_id, o.statusId, o.rentalTypeId,
        o.pickupAt, o.returnAt, o.actualReturnAt ?? null, o.rentalUnits,
        prod.currency, o.unitPrice, subtotal, 0, o.extraFeeAmount || 0, o.extraFeeNote ?? null,
        o.depositAmount || 0, total, (o.payments?.[0]?.method) || 'CASH',
        o.vehicleCheck?.odometerPickup ?? null, o.vehicleCheck?.fuelLevelPickup ?? null,
        o.vehicleCheck?.vehicleConditionPickup ?? null,
        o.vehicleCheck?.pickupImageUrls ? JSON.stringify(o.vehicleCheck.pickupImageUrls) : null,
        o.vehicleCheck?.odometerReturn ?? null, o.vehicleCheck?.fuelLevelReturn ?? null,
        o.vehicleCheck?.vehicleConditionReturn ?? null,
        o.vehicleCheck?.returnImageUrls ? JSON.stringify(o.vehicleCheck.returnImageUrls) : null,
        o.note ?? null, 'admin',
      ],
    );
    const orderId = ins.lastRowId;
    const code = `ORD-${String(orderId).padStart(6, '0')}`;
    await run(`UPDATE "order" SET order_code = ? WHERE id = ?`, [code, orderId]);

    // Insert payments
    let paid = 0;
    for (const p of (o.payments || [])) {
      await run(
        `INSERT INTO payment (order_id, amount, currency, method, kind, reference_no, note, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'admin')`,
        [orderId, p.amount, prod.currency, p.method, p.kind, p.referenceNo ?? null, p.note ?? null],
      );
      paid += p.amount;
    }
    let payStatus;
    if (paid <= 0)        payStatus = paid < 0 ? 'REFUNDED' : 'UNPAID';
    else if (paid >= total) payStatus = 'PAID';
    else                  payStatus = 'PARTIAL';
    await run(`UPDATE "order" SET paid_amount = ?, payment_status = ? WHERE id = ?`, [paid, payStatus, orderId]);

    createdCount++;
  }
  console.log(`  ✓ ${createdCount} orders (kèm payments)`);
}

// ─── Main ────────────────────────────────────────────────────
async function main() {
  console.log(KEEP ? '⚙ Mode: KEEP (append)' : '⚙ Mode: RESET (wipe order/payment/product first)');
  if (!KEEP) await wipe();
  console.log('▶ Insert locations...');
  const locIds = await insertLocations();
  console.log('▶ Insert products...');
  const productIds = await insertProducts(locIds);
  console.log('▶ Insert orders + payments...');
  await insertOrders(productIds);

  console.log('\n── Tổng kết ──');
  const c = async (sql) => (await first(sql))?.c ?? 0;
  console.log(`  location:   ${await c(`SELECT COUNT(*) AS c FROM location`)}`);
  console.log(`  product:    ${await c(`SELECT COUNT(*) AS c FROM product`)}`);
  console.log(`  order:      ${await c(`SELECT COUNT(*) AS c FROM "order"`)}`);
  console.log(`  payment:    ${await c(`SELECT COUNT(*) AS c FROM payment`)}`);
  console.log('\nMẫu danh sách đơn:');
  const orders = await all(
    `SELECT o.order_code, o.customer_name, o.phone, p.name AS product, rs.label AS status,
            o.total_amount, o.paid_amount, o.payment_status
     FROM "order" o
     LEFT JOIN product p ON p.id = o.product_id
     LEFT JOIN rental_status rs ON rs.id = o.rental_status_id
     ORDER BY o.id ASC`,
  );
  console.table(orders);
}

main().catch((e) => { console.error('FAIL:', e); process.exit(1); });
