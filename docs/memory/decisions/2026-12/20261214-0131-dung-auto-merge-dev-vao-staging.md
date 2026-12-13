---
id: 20261214-0131-dung-auto-merge-dev-vao-staging
chu_de: ci/staging
trang_thai: de-xuat
loai: bat-buoc
do_chac: cung
nguoi_chot: Dũng
ap_dung: [.github/workflows/promote-staging.yml]
tags: []
test_giu: []
---
Luật hiện giờ: mỗi push vào `dev`, workflow tạo hoặc cập nhật một PR `dev` → `staging`; CI xanh thì GitHub auto-merge, kiểu merge commit.
Thay đổi: trước đây PR `dev` → `staging` do người mở và merge tay.
Giữ nguyên: không push thẳng `staging`, không `--force`; CI hiện có (`check`, `database`, `e2e`, `docs`) là điều kiện merge.
Vì sao: bớt việc tay, `staging` luôn theo kịp `dev`.
Lời gốc: "Mỗi push vào dev" — "Auto-merge khi CI xanh"
Đã thử, bỏ: lịch hằng ngày, bấm tay, chỉ mở PR không merge.
