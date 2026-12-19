# Báo giá Ford

App báo giá xe Ford chạy trên iPhone (thêm vào Màn hình chính), dữ liệu lưu ngay trong máy, dùng được khi không có mạng.

## Chức năng

- **Báo giá**: chọn xe, màu, cá nhân/công ty, kinh doanh, tỉnh. Có ô "Đúng chính sách" để tự điền mức giảm và quà. Quà tặng, bảo hiểm thân vỏ, phí đường bộ, TNDS, dịch vụ đều có nút Hiện/Ẩn. Xuất ảnh báo giá (tiếng Việt hoặc song ngữ Anh, Trung, Hàn) và gửi qua Zalo.
- **Chính sách**: dán tin nhắn Zalo, app tự đọc tên xe, mức giảm và quà, anh duyệt rồi lưu. Xe không có trong tin nhắn thì giữ chính sách cũ. Có thể sửa tay, sửa từ viết tắt và xem lịch sử.
- **Trả góp**: dư nợ giảm dần, tỷ lệ vay 60/70/80% hoặc tự nhập, thời hạn 3–7 năm. So sánh các ngân hàng và xem lịch trả từng tháng.
- **Dữ liệu**: giá xe (dòng xe, phiên bản, màu, giá tính thuế tay), tỉnh, các loại phí, thông tin đại lý, sao lưu và khôi phục.
- **Lịch sử**: các báo giá đã xuất, chạm vào để mở lại.

## Cài lên iPhone

1. Mở địa chỉ app bằng Safari.
2. Bấm nút Chia sẻ, chọn "Thêm vào MH chính".

## Lưu ý

Dữ liệu chỉ nằm trên điện thoại đó. Sau mỗi lần cập nhật giá, anh vào Dữ liệu › Đại lý, sao lưu › **Sao lưu** để giữ một bản dự phòng.

## Kỹ thuật

- HTML/JS thuần, không cần bước build.
- Kiểm thử phần tính toán: `npm test`.
- Khi sửa code, tăng số `CACHE` trong `sw.js` để điện thoại tải bản mới.
