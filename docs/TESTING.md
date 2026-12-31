# Kế hoạch kiểm thử

## Tự động trong CI

`npm run check` phải đạt trước khi hợp nhất: ESLint không warning, TypeScript strict, Vitest và production build. Các unit test hiện bao phủ RBAC, Zod cho sản phẩm/dòng chứng từ, tính chênh lệch và chặn xuất vượt tồn.

Baseline hiện tại: 19 test Vitest và 16 lượt E2E (8 kịch bản × desktop/mobile). Ngoài ra đã kiểm tra `next start` không có keys: health `503`, route riêng tư chuyển về `login?error=config` và deployment không tự mở demo.

Playwright chạy 8 kịch bản trên cả desktop/mobile: đăng nhập, dashboard, quét → phiếu, danh mục, nhập kho, Serial, kiểm kê/cấu hình và menu responsive:

```bash
npx playwright install chromium
npm run test:e2e -- --project=chromium
```

## Integration với Supabase local

Chạy bộ tích hợp tự động trên Docker Desktop, OrbStack hoặc container runtime tương thích:

```bash
npm run db:start
npm run db:reset
npm run db:lint
npm run test:supabase
```

`test:supabase` tự tạo bốn user `admin/manager/staff/viewer`, gán phạm vi kho và kiểm tra các ca P0 sau trên Auth/PostgREST/PostgreSQL/Realtime thực:

- Xuất SKU 11 khi tồn 10: RPC lỗi; stock và ledger không đổi.
- Hai phiên đồng thời cùng xuất 7 khi tồn 10: tối đa một phiên thành công.
- Nhập lại Serial đang `in_stock`: unique constraint/RPC chặn toàn bộ phiếu.
- Viewer gọi trực tiếp RPC tạo chứng từ: bị từ chối.
- Staff chốt kiểm kê: bị từ chối; manager chốt thành công.
- Snapshot kiểm kê chứa từng Serial; đếm thiếu chuyển Serial sang `missing` và tạo ledger điều chỉnh.
- Hai kho mở kiểm kê cùng thời điểm không trùng mã; kho đang kiểm kê chặn nhập/xuất và hủy phiên mở lại nghiệp vụ.
- Đổi sản phẩm từ SKU sang Serial sau giao dịch: trigger chặn.
- `inventory_reconciliation()` không trả dòng sau mỗi kịch bản.

Vitest dùng PGlite áp dụng toàn bộ migration `0001`–`0007` trên PostgreSQL sạch và kiểm tra RPC SKU/Serial/kiểm kê. Test này bắt lỗi cú pháp và invariant DB trong CI ngay cả khi runner không có Docker; `test:supabase` bổ sung kiểm chứng Auth/Realtime/RLS thực.

Kiểm tra riêng UI production bằng tài khoản manager local do `test:supabase` tạo:

```bash
# Terminal 1
npm run dev:supabase

# Terminal 2
npm run test:e2e:production
```

Bài test xác nhận health Supabase, thông báo khi sai mật khẩu, đăng nhập lại trên cùng form, tải dashboard đúng profile và đăng xuất. Có thể đổi URL/tài khoản bằng `PRODUCTION_E2E_URL`, `PRODUCTION_E2E_EMAIL`, `PRODUCTION_E2E_PASSWORD`.

## Camera và thiết bị

- Android Chrome, iOS Safari và Desktop Chrome/Edge.
- Đủ sáng, thiếu sáng vừa, mã nhỏ/nghiêng và camera bị từ chối.
- Xác nhận HTTPS, camera sau, dừng stream khi rời trang, debounce và nhập tay.

## Tiêu chí phát hành

- 100% P0 và smoke test đạt; không còn Critical/High chưa chấp nhận.
- Test RLS cả UI lẫn gọi trực tiếp.
- Tồn khớp ledger; camera đạt ma trận tối thiểu; UAT có chữ ký.
