# Hàm nghiệp vụ trong `logic/`

Mẫu: `modules/strip/logic/shot.ts`, test `modules/strip/logic/shot.test.ts`.

## Hợp đồng

1. Hàm thuần: không đọc `window`, `Date.now()`, mạng, DB. Thời gian và id truyền vào qua tham số.
2. Kiểu đặt ở `types.ts` của module; export qua `index.ts`.
3. Mỗi hàm có test: ca thường, giá trị biên (0, 1, tối đa, rỗng), đầu vào sai.
4. Test kiểm kết quả trả về, không kiểm hàm nội bộ được gọi.
5. Độ phức tạp dưới 15: `return` sớm, bảng tra thay cho chuỗi `if`.

## Đừng làm

- Đặt luật nghiệp vụ trong component hoặc route.
- Sửa test cho xanh khi hàm sai. Test sai thì báo người điều phối.
