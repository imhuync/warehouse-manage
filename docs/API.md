# RPC và mô hình quyền

## RPC công khai cho user đã xác thực

- `lookup_by_code(code, warehouse_id)`: tra SKU/barcode/Serial và tồn khả dụng.
- `create_warehouse_document(type, warehouse_id, partner_id, note, lines)`: nhập/xuất nguyên tử.
- `open_stock_take(warehouse_id, note)`: manager/admin tạo snapshot.
- `submit_stock_count(stock_take_id, item_id, counted_qty, reason)`: ghi số đếm.
- `close_stock_take(stock_take_id)`: manager/admin điều chỉnh và ghi ledger.
- `cancel_stock_take(stock_take_id, reason)`: manager/admin hủy phiên mà không thay đổi tồn.
- `inventory_reconciliation()`: trả duy nhất các dòng stock lệch ledger trong phạm vi kho.
- `get_wms_snapshot()`: read-model JSON đã lọc theo kho cho dashboard/UI production.
- `complete_stock_take(...)`: API tương thích cho kiểm kê nhanh SKU; UI production dùng quy trình mở → staff lưu số đếm → manager chốt.

Kiểm kê production snapshot cả dòng SKU và từng Serial. Serial không tìm thấy khi đếm được chuyển sang trạng thái `missing`, tạo giao dịch điều chỉnh `-1` và được đối soát cùng ledger Serial.
Kho bị khóa nhập/xuất trong suốt phiên kiểm kê để snapshot không bị giao dịch đồng thời ghi đè; hủy hoặc chốt phiên sẽ mở lại nghiệp vụ.

Mọi RPC là `security definer`, đặt `search_path = public`, thu hồi quyền `public`, kiểm tra Auth/RBAC và phạm vi kho trước khi ghi.

## Ma trận quyền

| Chức năng | Viewer | Staff | Manager | Admin |
| --- | --- | --- | --- | --- |
| Xem danh mục/tồn trong kho | Có | Có | Có | Có |
| Tạo nhập/xuất | Không | Có | Có | Có |
| Đếm kiểm kê | Không | Có | Có | Có |
| Mở/chốt kiểm kê | Không | Không | Có | Có |
| Quản lý danh mục | Không | Không | Có | Có |
| Quản lý user/kho | Không | Không | Không | Có |

RLS là lớp bảo vệ cuối; ẩn nút ở UI không được coi là phân quyền.
