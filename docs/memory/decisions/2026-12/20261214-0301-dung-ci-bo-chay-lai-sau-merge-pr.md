---
id: 20261214-0301-dung-ci-bo-chay-lai-sau-merge-pr
chu_de: ci-chay-mot-lan
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [.github/workflows/ci.yml]
tags: [ci, e2e]
test_giu: []
---
Luật hiện giờ: CI chạy đủ 4 job (`check`, `docs`, `database`, `e2e`) ở mọi PR vào `dev`, `staging`, `main` và ở mọi push lên `dev`.
Thay đổi: `e2e` chỉ chạy ở PR vào `staging` và `main`. Thêm job `gate` chạy trước: thêm job `gate` chạy trước. Push lên `dev` là merge của một PR, code giống hệt code CI đã kiểm thì các job còn lại bỏ qua. "Giống hệt" là: tree của commit push trùng tree của head PR, và đã có lần CI xanh cho head đó.
Giữ nguyên: push thẳng lên `dev` vẫn chạy đủ CI, kể cả bước kiểm migration. PR vào `staging`, `main` chạy đủ 4 job.
Vì sao: một thay đổi qua PR từng chạy CI 3 lần trước khi vào `staging`; giờ là 2, và `e2e` chỉ 1. Nếu `dev` có commit mới chen vào giữa lúc PR chạy CI và lúc merge thì tree khác nhau, CI chạy lại đủ, nên hai PR xanh riêng nhưng hỏng khi gộp vẫn bị bắt ở `dev`.
Lời gốc: "có người sẽ push thẳng dev nên tôi muốn giữ 1, đồng ý 2 chỉ chạy ở PR vào staging với main thôi" ; "ok duyệt"
Đã thử, bỏ: bỏ hẳn trigger `push: dev` (mất kiểm khi có người push thẳng); bật "Require branches to be up to date" cho `dev` (ai merge sau phải cập nhật nhánh, chờ CI lại).
