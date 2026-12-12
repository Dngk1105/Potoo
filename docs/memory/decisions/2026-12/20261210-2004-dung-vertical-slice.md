---
id: 20261210-2004-dung-vertical-slice
chu_de: kien-truc/tang-import
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [eslint.config.mjs]
tags: [kien-truc, dinh-vi]
test_giu: []
---
Luật hiện giờ: Vertical Slice, import một chiều: app → màn hình → năng lực → strip → core. Module khác chỉ import qua index.ts. Hàm chia theo ý nghĩa, lint bằng bộ có sẵn.
Vì sao: Người dễ hiểu, AI làm tốt, mở đường cho service sau này.
Lời gốc: "Tôi muốn có một kiến trúc code người có thể dễ dàng hiểu mà AI cũng có khả năng làm tốt. Ngoài ra khả năng mở cho service sau này" (proposals/user-words.md, mục 4)
