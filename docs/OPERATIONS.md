# Runbook vận hành

## Nhịp kiểm tra

- Hằng ngày: lỗi P1/P2, RPC thất bại, Auth/RLS bất thường, dung lượng và kết nối.
- Hằng tuần: truy vấn chậm, camera, Realtime reconnect và backlog hỗ trợ.
- Hằng tháng: đối soát ledger, tài khoản/quyền, dependency và backup.
- Hằng quý: diễn tập restore, rà soát RLS và tài khoản quản trị.

## Sự cố

1. Ghi nhận thời gian, phạm vi, user, thiết bị, phiếu/mã hàng và bằng chứng.
2. Phân loại P1–P4; cô lập tác nhân gây sai, có thể tạm dừng ghi.
3. Chẩn đoán log/app/DB và thay đổi gần nhất; không sửa trực tiếp tồn.
4. Rollback hoặc hotfix đã test; mọi sửa dữ liệu phải có script trong transaction và phê duyệt.
5. Chạy `inventory_reconciliation()`, kiểm tra Serial và smoke test.
6. Viết hậu kiểm không đổ lỗi, có hành động phòng ngừa và thời hạn.

## Backup

```bash
pg_dump "$DATABASE_URL" -Fc -f "backup_$(date +%Y%m%d_%H%M).dump"
pg_restore --clean --no-owner -d "$RESTORE_TARGET_URL" backup.dump
```

Chỉ coi backup là hợp lệ sau khi đã phục hồi thử vào môi trường cô lập và đối chiếu thành công.

