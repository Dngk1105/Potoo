# Số đo session (F2)

Lệnh: `node scripts/measure-session.mjs`. Chỉ đọc, chạy trên database local qua container `supabase_db_potoo`.

## Kết quả (2026-12-10, database local)

```
Đo trên database local (chỉ đọc)
- Shot trong database: 529, có file trong Storage: 524
- Dung lượng một shot, trung bình: 16.8 KB
- Dung lượng một shot, p50 / p95: 16.4 KB / 19.9 KB
- Số round đo được: 189
- Thời gian một round (kể cả đếm ngược), trung bình: 6.9 giây
- Thời gian một round, p50 / p95: 6.6 giây / 8.7 giây
- Sau đếm ngược (chờ đủ shot), trung bình: 0.9 giây
```

## Cách đọc

- Một round = từ lúc server ghi lệnh chụp (`k407_shot_events.created_at`) tới shot cuối của lần thử đó (`shots.created_at`). Có cả đếm ngược (`delay_ms`).
- "Sau đếm ngược" = thời gian round trừ `delay_ms`: phần chờ đủ shot từ mọi máy.

## Chưa đo được, đừng dùng làm số cam kết

- Dữ liệu là test tự động (cam giả, một máy, mạng nội bộ). Ảnh cam giả nhỏ nên 17 KB thấp hơn ảnh thật; **ước tính** ảnh thật vài chục tới vài trăm KB, chưa đo.
- Thời gian round qua mạng thật, điện thoại thật: chưa đo (việc C12 trong `progress.md`).
- Không tính file `.mask.png` và ảnh strip xuất: script chỉ đếm file trong bảng `shots`.
- Sức chứa `ROOM_CAPACITY`: chưa có căn cứ đo, giữ ước tính 15 room.
