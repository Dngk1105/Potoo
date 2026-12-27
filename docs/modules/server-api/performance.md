# Báo cáo hiệu năng

Số đo hiệu năng được ghi vào Supabase theo cơ chế best-effort. Không có dashboard hiệu năng trong app. Quản trị chạy truy vấn đọc để lập báo cáo từ project cần kiểm tra.

## Cách xem

1. Xác nhận đúng project và quyền truy cập. SQL Editor có thể cấp quyền rộng hơn quyền đọc số đo hiệu năng; nhóm phải kiểm tra quyền thực tế của từng người trước staging.
2. Chạy `scripts/performance-metrics.sql` để xem Web Vitals và số đo khác. Chạy `scripts/performance-request-metrics.sql` để xem thời gian và kết quả theo request đã được instrument.
3. Dùng `scripts/session-metrics.sql` và `scripts/round-metrics.sql` để xem session và round. Không chạy các script ghi hoặc dọn dữ liệu để lập báo cáo.
4. Nếu xuất kết quả, giới hạn người nhận và nơi lưu theo quyền của nhóm. Kết quả số ít vẫn có thể nhạy cảm dù không có ID.

Mỗi script chạy riêng trên từng project. Khoảng thời gian là 168 giờ gần nhất; nhóm theo ngày UTC có thể có ngày đầu không đủ 24 giờ. Job dọn số đo chi tiết khi đủ 7 ngày chạy mỗi giờ; job trễ hoặc lỗi có thể xóa muộn hơn.

## Cách đọc

- Web Vitals dùng p75 từ các mẫu gốc trong toàn khoảng. Các thời gian khác dùng p50 và p95; luôn xem kèm số mẫu. Không tính trung bình percentile theo ngày thành percentile của cả khoảng.
- Số đo request do client báo, không phải bằng chứng kiểm toán phía server. Số request đã ghi không cho biết số request đã mất; không suy ra coverage từ log.
- Thời gian server nằm trong thời gian client; các phase phụ thuộc nằm trong thời gian server. Chỉ đối chiếu phase khi cùng request có đủ số đo. Không cộng hoặc trừ các percentile độc lập.
- Thời gian tới Supabase, Storage hoặc LiveKit là round-trip đo được, không phải CPU time của dịch vụ. Browser gọi thẳng Supabase hoặc Storage không có thời gian app server nếu không có số đo tương ứng.
- Số đo không có là thiếu dữ liệu, không phải 0. RTT mạng là từ sender tới LiveKit/SFU, không phải độ trễ đầu-cuối giữa hai user.
- `round_start` đo request phát round, gồm cả request chụp lại; request HTTP lỗi được đo tới lúc nhận header. `shot_record` đo request xác nhận object và ghi metadata, không phải upload bytes.
- `shot_upload` đo từng request upload bytes trực tiếp tới Storage, gồm cả lần thử lại từ queue. Queue được ghi vào máy không phải upload thành công. Số request không phải số shot; log hiện không phân biệt lần thử đầu và lần thử lại.
- `scripts/round-metrics.sql` chỉ tính tỷ lệ retry từ round đã đối soát; hiển thị riêng round chưa đối soát và partial. Event queue upload rồi khôi phục không phải hai shot độc lập.

Các phép đo và script mới trong nhánh làm việc cần được kiểm thử và áp migration theo quy trình trước khi dùng trên staging. Quyền truy cập project, metadata do nền tảng tự ghi, backup, thời hạn lưu và chi phí phải được kiểm tra riêng; chính sách dọn bảng không chứng minh mọi bản sao đã bị xóa.
