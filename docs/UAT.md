# Kịch bản UAT

Người tham gia: thủ kho, quản lý kho và quản trị viên. Ghi `Đạt`, `Đạt có điều kiện` hoặc `Không đạt`, kèm bằng chứng và người xác nhận.

1. Admin tạo/khóa user, gán vai trò và phạm vi kho; user ngoài phạm vi không đọc/ghi được.
2. Manager tạo SKU và Serial, phát hiện SKU/barcode trùng.
3. Staff nhập SKU bằng camera và nhập tay; tồn cập nhật ở phiên trình duyệt thứ hai trong 2 giây.
4. Staff nhập Serial mới và bị chặn khi nhập Serial trùng.
5. Xuất SKU đủ/thiếu tồn; thiếu tồn không để lại phiếu hoặc ledger dở dang.
6. Xuất Serial đúng/sai kho và Serial đã xuất.
7. Manager mở kiểm kê, staff đếm, manager chốt và giải thích chênh lệch.
8. Manager xuất báo cáo CSV, truy vết Serial và đối chiếu tồn với ledger.
9. Từ chối camera, mất mạng và hết phiên đều có thông báo/cách phục hồi rõ ràng.

UAT chỉ hoàn tất khi không còn Critical/High, mọi điều kiện còn lại có owner và hạn xử lý.

