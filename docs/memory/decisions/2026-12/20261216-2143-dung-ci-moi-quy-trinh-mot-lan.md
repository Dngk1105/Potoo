---
id: 20261216-2143-dung-ci-moi-quy-trinh-mot-lan
trang_thai: hieu-luc
nguoi_chot: Dũng
de_len: 20261214-0301-dung-ci-bo-chay-lai-sau-merge-pr
nhan: doi-y
---
Luật hiện giờ: Một tree code chỉ chạy `check`, `docs`, `database` một lần và `e2e` một lần trên toàn quy trình `feat/*` → `dev` → `staging` → `main`. Job `gate` bỏ qua job khi tree của code sắp kiểm trùng tree của một commit đã có lần CI xanh (với `e2e`: lần đó có job `e2e` xanh). Commit được dò là commit đang kiểm, cha và ông của nó.
Thay đổi: `gate` không còn chỉ xét push lên `dev` sau merge PR. Giờ xét mọi sự kiện, gồm PR `dev` → `staging` (cùng SHA với lần push lên `dev`) và PR `staging` → `main` (cùng tree với lần đã kiểm ở staging). Với PR, tree so sánh là tree của commit merge thử mà CI kiểm.
Giữ nguyên: Trigger `push: dev`, vì có người push thẳng lên `dev`. `e2e` chỉ chạy ở PR vào `staging` và `main`. Tree khác (push thẳng, nhánh `fix/*` vào `staging`, `staging` có commit chưa về `dev`) thì chạy đủ.
Vì sao: PR #38 `dev` → `staging` chạy lại `check`, `docs`, `database` trên đúng commit vừa xanh ở push lên `dev`. Mục đích: quy trình nào cũng chỉ kiểm một lần, tiết kiệm thời gian.
Lời gốc: "Đồng ý cho đổi nhé. Mục đích là một quy trình bất kì thì vẫn chỉ cần chạy 1 lần check thôi nhằm tiết kiệm thời gian"
Đã thử, bỏ: Bỏ `staging` khỏi trigger `pull_request` và tách `e2e.yml` (PR `fix/*` vào `staging` mất check bắt buộc, bị kẹt). Thêm `if:` skip theo `head_ref` không kiểm lần push đã xanh chưa (job skip tính là đạt, che lần đỏ).
