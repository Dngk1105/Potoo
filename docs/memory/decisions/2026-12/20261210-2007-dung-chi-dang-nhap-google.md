---
id: 20261210-2007-dung-chi-dang-nhap-google
chu_de: auth/dang-nhap
trang_thai: hieu-luc
loai: bat-buoc
do_chac: mem
nguoi_chot: Dũng
ap_dung: [core/adapters/real/supabase-auth.ts]
tags: [auth, dinh-vi]
test_giu: []
---
Luật hiện giờ: Người dùng chỉ đăng nhập bằng Google OAuth. Không có đăng ký email. Đăng nhập mật khẩu chỉ cho tài khoản mẫu khi phát triển và e2e.
Vì sao: Tránh mail giả và giới hạn gửi mail của Supabase.
Lời gốc: "dùng đăng nhập bằng google không được hở bạn, oauth thôi, như vậy tránh được mail giả rùi" (proposals/user-words.md)
Đã thử, bỏ: Đăng ký bằng email.
