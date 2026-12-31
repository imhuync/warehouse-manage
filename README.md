# KhoFlow WMS v1.0

Hệ thống quản lý kho theo SRS/SDD trong Notion: Next.js App Router, Supabase Auth/PostgreSQL/Realtime, hai luồng SKU và Serial, quét Barcode/QR bằng camera, nhập–xuất–kiểm kê nguyên tử và sổ giao dịch truy vết.

## Tính năng

- Dashboard tồn kho, cảnh báo định mức và giao dịch gần đây.
- Danh mục sản phẩm SKU/Serial, kho, vị trí, nhà cung cấp và khách hàng.
- Camera scanner WebRTC/ZXing, chống đọc lặp 1,5 giây và nhập mã thủ công.
- Nhập/xuất kho qua một RPC PostgreSQL nguyên tử; chặn tồn âm và Serial trùng.
- Kiểm kê theo snapshot, nhập số đếm, chốt chênh lệch và tạo audit trail.
- Supabase Realtime cho bảng tồn và Serial; báo cáo CSV.
- RBAC gồm `admin`, `manager`, `staff`, `viewer`, giới hạn theo kho bằng RLS.
- Chế độ demo không cần dịch vụ bên ngoài để xem và thử toàn bộ giao diện.

## Chạy nhanh

Yêu cầu Node.js 22+ và npm.

```bash
npm install
npm run dev
```

Mở `http://localhost:3000`. Khi chưa có `.env.local`, ứng dụng tự chạy chế độ demo với dữ liệu được lưu trên trình duyệt. Tài khoản mẫu: `manager@khoflow.vn` / `demo12345`. Trang health check: `GET /api/health`.

## Kết nối Supabase

1. Sao chép `.env.example` thành `.env.local`, điền URL, anon key và service-role key phía server.
2. Cài Docker Desktop hoặc OrbStack và kiểm thử local:

```bash
npx supabase start
npx supabase db reset
npm run db:lint
npm run test:supabase
```

3. Với project từ xa, chạy `npx supabase link --project-ref <ref>` rồi `npx supabase db push --include-seed`.
4. Đặt `BOOTSTRAP_ADMIN_EMAIL` và chạy `npm run supabase:bootstrap`.
5. Cấu hình Site URL/Redirect URL về `/auth/callback`; production phải dùng HTTPS.

Không đưa `SUPABASE_SERVICE_ROLE_KEY` vào client. Nghiệp vụ kho dùng session + RLS/RPC; service role chỉ nằm trong Server Action quản trị và script bootstrap. Xem [hướng dẫn triển khai](docs/DEPLOYMENT.md).

## Cấu trúc

```text
src/app/                 # Route, layout, health/auth callback
src/components/          # UI và các luồng tương tác
src/features/            # Server Actions theo module
src/lib/                 # Supabase, RBAC, validation, realtime
supabase/migrations/     # Schema, RLS và RPC nguyên tử
supabase/seed.sql        # Danh mục mẫu có thể tái tạo
e2e/                     # Playwright smoke tests
docs/                    # Kiểm thử, triển khai, vận hành, UAT
```

## Kiểm tra chất lượng

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:supabase
```

`npm run check` chạy bốn bước CI chính. Test tích hợp RLS/RPC cần Supabase local; xem [docs/TESTING.md](docs/TESTING.md).

## Quy tắc dữ liệu cốt lõi

- Client không có policy ghi trực tiếp vào `stock`, `product_serials`, `inventory_transactions`, chứng từ hoặc kiểm kê.
- `create_warehouse_document` xác thực vai trò/phạm vi kho, tạo phiếu, cập nhật SKU/Serial và ledger trong một transaction.
- `stock.qty >= 0`, Serial duy nhất toàn hệ thống, và không đổi tracking type sau khi có giao dịch.
- Mọi Server Action production xác thực user; RLS tiếp tục kiểm tra quyền ở DB.
- Ảnh/video camera chỉ được giải mã tại client và không được lưu.

## Tài liệu bàn giao

- [Kiểm thử](docs/TESTING.md)
- [Triển khai và rollback](docs/DEPLOYMENT.md)
- [Runbook vận hành](docs/OPERATIONS.md)
- [Kịch bản UAT](docs/UAT.md)
- [RPC và mô hình quyền](docs/API.md)

## Giới hạn cần đầu vào bên ngoài

Mã nguồn, build, migration và tài liệu đã sẵn sàng. Go-live thực tế vẫn cần Supabase project, domain/HTTPS, dữ liệu đầu kỳ, thiết bị thật để kiểm thử camera, tài khoản hosting và người dùng nghiệp vụ ký UAT.
