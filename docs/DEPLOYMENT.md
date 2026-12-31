# Triển khai KhoFlow production

## 1. Điều kiện phát hành

- Node.js 22+, Docker Desktop/OrbStack (nếu kiểm thử Supabase local), Supabase CLI và tài khoản Vercel.
- `npm ci && npm run check && npm run test:e2e` đạt.
- Staging và production dùng hai Supabase project riêng.
- Có domain HTTPS, người chịu trách nhiệm backup/rollback và người ký UAT.

## 2. Tạo và cấu hình Supabase

Tạo project trong Supabase Dashboard, lưu `Project URL`, `anon key`, `service_role key`, database password và project ref. Không đưa `service_role` vào biến `NEXT_PUBLIC_*` hoặc commit vào Git.

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push --dry-run
npx supabase db push --include-seed
```

`--dry-run` phải chỉ liệt kê các migration mong đợi. `--include-seed` nạp kho, vị trí, danh mục và đối tác mẫu; không tạo số dư tồn giả. Không dùng `supabase db reset --linked` trên production vì lệnh reset xóa các đối tượng/dữ liệu từ xa.

Trong Supabase Dashboard → Authentication → URL Configuration:

- Site URL: `https://wms.example.com`
- Redirect URLs: `https://wms.example.com/auth/callback`
- Development: `http://localhost:3000/auth/callback`
- Preview nếu cần: mẫu Vercel riêng của tổ chức, không dùng wildcard rộng cho production.

Thiết lập SMTP riêng trước khi mời người dùng thật. Email mời từ trang Cấu hình dùng `/auth/callback` và phải nằm trong allow-list redirect.

## 3. Biến môi trường

Tạo `.env.local` để kiểm thử production locally:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_ENABLE_DEMO=false
BOOTSTRAP_ADMIN_EMAIL=admin@company.com
```

Không đặt `NEXT_PUBLIC_ENABLE_DEMO=true` trên staging/production. Khi build production thiếu Supabase keys, ứng dụng chủ động fail closed thay vì mở dữ liệu demo; cờ này chỉ dành cho một deployment demo có chủ đích.

Khởi động lại `npm run dev` sau khi đổi biến môi trường. Kiểm tra `GET /api/health` phải trả `"mode":"supabase"`.

`SUPABASE_SERVICE_ROLE_KEY` chỉ được đọc phía server cho health check, Server Action quản trị và script bootstrap. Nếu khóa xuất hiện trong log, client bundle hoặc lịch sử Git, dừng triển khai và rotate ngay.

## 4. Bootstrap Admin đầu tiên

```bash
npm run supabase:bootstrap
```

Script tìm hoặc mời `BOOTSTRAP_ADMIN_EMAIL`, tạo profile và gán vai trò `admin`. Người nhận mở email để đặt mật khẩu. Sau khi đăng nhập, Admin dùng Cấu hình → Người dùng production để mời tài khoản và gán vai trò/kho.

Admin truy cập mọi kho; Manager/Staff/Viewer phải được gán membership kho. Tài khoản chưa có profile hoặc bị khóa sẽ không tải được snapshot production.

## 5. Deploy Next.js lên Vercel

Import repository trong Vercel hoặc dùng CLI:

```bash
npx vercel link
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
npx vercel env add SUPABASE_SERVICE_ROLE_KEY production
npx vercel env add NEXT_PUBLIC_SITE_URL production
npx vercel env add NEXT_PUBLIC_ENABLE_DEMO production
npx vercel --prod
```

Đặt `NEXT_PUBLIC_SITE_URL` thành domain HTTPS chính thức. Mỗi lần thay biến môi trường phải redeploy; biến mới không áp dụng ngược cho deployment cũ.

Sau deploy:

1. `/api/health` trả HTTP 200 và `mode=supabase`.
2. Admin đăng nhập, xem đúng tên/vai trò/kho.
3. Tạo SKU, nhập/xuất SKU, nhập/xuất Serial và chặn tồn âm/Serial trùng.
4. Mở hai trình duyệt để xác nhận Realtime dưới 2 giây.
5. Chốt kiểm kê, xuất CSV, chạy Cấu hình → Đối soát; kết quả phải không có sai lệch.
6. Kiểm tra Viewer không thấy khả năng ghi; Staff không thể chốt kiểm kê; Manager không quản lý user.

## 6. Backup, migration và rollback

Trước mỗi `db push`, backup DB và ghi nhận tổng tồn/Serial. Migration phải chạy staging trước production.

```bash
pg_dump "$DATABASE_URL" -Fc -f "backup_$(date +%Y%m%d_%H%M).dump"
pg_restore --clean --no-owner -d "$RESTORE_TARGET_URL" backup.dump
```

Rollback frontend bằng deployment trước trên Vercel. Không rollback migration dữ liệu bằng cách xóa bảng hoặc reset project. Nếu migration cần đảo, tạo migration thuận mới, kiểm thử trên bản restore và được nghiệp vụ phê duyệt. Sau mọi khôi phục phải chạy `inventory_reconciliation()` và smoke test lại.

## 7. Nguồn tham chiếu

- Supabase CLI `db push`: https://supabase.com/docs/reference/cli/supabase-projects-list
- Supabase Auth redirect URLs: https://supabase.com/docs/guides/auth/redirect-urls
- Vercel environment variables: https://vercel.com/docs/environment-variables
