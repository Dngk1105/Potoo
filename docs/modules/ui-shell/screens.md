# Màn hình: `ui-shell`

<!-- Mỗi màn một mục. Thêm ảnh wireframe vào images/ cạnh file này nếu có. -->

## Đăng nhập

**Route:** `/login` · **Ai vào được:** khách chưa đăng nhập (user đã đăng nhập được `proxy.ts` chuyển về `/` hoặc tham số `next` hợp lệ)

**Mục đích:** xác thực user bằng Google OAuth hoặc email và mật khẩu qua `AuthPort`.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Cảnh báo callback lỗi | Hộp cảnh báo `role="alert"` khi OAuth callback trả về `?auth=error` | URL có `auth=error` |
| Nút `Đăng nhập với Google` | `Button` (`variant="outline"`, `size="lg"`) gọi OAuth qua `AuthPort` | Luôn hiện |
| Form email và mật khẩu | `Input` email, `Input` mật khẩu kèm nút hiện/ẩn mật khẩu (`44×44 px`), validate bằng `react-hook-form` + `zod` | Luôn hiện |
| Lỗi inline từng trường | Văn bản `text-destructive` (`role="alert"`) ngay dưới ô nhập sai | Trường không hợp lệ sau khi chạm hoặc submit |
| Nút `Đăng nhập` | `Button` (`variant="pill"`, `size="lg"`) khóa và hiện spinner khi đang gửi | Luôn hiện |
| Liên kết `Đăng ký ngay` | Chuyển sang `/register`, giữ nguyên tham số `next` hợp lệ nếu có | Luôn hiện |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Bấm `Đăng nhập với Google` | `AuthPort.signIn({ method: "google", redirectTo })` | `redirectTo` trỏ về `/auth/callback` (kèm `?next=` nếu có); nhận `status: "redirect"` thì chuyển trình duyệt tới `url` |
| Submit form email | `AuthPort.signIn({ method: "email", email, password })` | Thành công: hiện `Toast` và chuyển tới `next` đã lọc hoặc `/` |
| Truy cập `/room/*`, `/gallery/*`, `/profile/*`, `/account/*` khi chưa đăng nhập | `proxy.ts` kiểm tra `getClaims()` | Chuyển hướng `307` về `/login?next=<path>` và giữ nguyên cookie đã làm mới |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| Email trống, sai định dạng hoặc mật khẩu dưới 6 ký tự | Lỗi inline dưới ô nhập tương ứng, gán `aria-invalid="true"` |
| Sai thông tin đăng nhập, email chưa xác nhận hoặc lỗi server | `Toast` (`variant="destructive"`) kèm thông báo tiếng Việt |
| Mất mạng hoặc thiếu cấu hình Supabase | `Toast` (`variant="destructive"`) hướng dẫn kiểm tra mạng hoặc biến môi trường |

## Đăng ký

**Route:** `/register` · **Ai vào được:** khách chưa đăng nhập (user đã đăng nhập được `proxy.ts` chuyển về `/` hoặc tham số `next` hợp lệ)

**Mục đích:** tạo tài khoản mới bằng email và mật khẩu qua `AuthPort`, xử lý đủ hai trạng thái xác nhận email và đăng nhập ngay.

| Thành phần | Mô tả | Hiện khi |
|---|---|---|
| Form đăng ký | `Input` email, mật khẩu (tối thiểu 6 ký tự), xác nhận mật khẩu kèm nút hiện/ẩn (`44×44 px`), validate bằng `react-hook-form` + `zod` | Chưa gửi hoặc chưa cần xác nhận email |
| Lỗi inline từng trường | Văn bản `text-destructive` (`role="alert"`) khi email sai, mật khẩu ngắn hoặc xác nhận không khớp | Trường không hợp lệ sau khi chạm hoặc submit |
| Nút `Đăng ký` | `Button` (`variant="pill"`, `size="lg"`) khóa và hiện spinner khi đang gửi | Form đăng ký đang mở |
| Thẻ xác nhận email | Thông báo đã gửi liên kết kích hoạt tới email vừa đăng ký, nút quay về `/login` và nút đổi email khác | `AuthPort.signUp()` trả về `status: "confirmation-required"` |
| Liên kết `Đăng nhập` | Chuyển sang `/login`, giữ nguyên tham số `next` hợp lệ nếu có | Form đăng ký đang mở |

### Sự kiện

| Khi | Gọi | Ghi chú |
|---|---|---|
| Submit form đăng ký | `AuthPort.signUp({ email, password, redirectTo })` | `redirectTo` trỏ về `/auth/callback` (kèm `?next=` nếu có) |
| Nhận `status: "confirmation-required"` | Cập nhật state sang thẻ xác nhận email và hiện `Toast` | Không chuyển trang tự động |
| Nhận `status: "signed-in"` | Hiện `Toast` và điều hướng tới `next` đã lọc hoặc `/` | Gọi `router.push()` và `router.refresh()` |

### Trạng thái lỗi

| Tình huống | Màn hiện |
|---|---|
| Email không hợp lệ, mật khẩu dưới 6 ký tự hoặc xác nhận mật khẩu không khớp | Lỗi inline ngay dưới trường sai, gán `aria-invalid="true"` |
| Email đã tồn tại, quá giới hạn yêu cầu hoặc lỗi server | `Toast` (`variant="destructive"`) mô tả lỗi tiếng Việt |
| Mất mạng hoặc thiếu cấu hình Supabase | `Toast` (`variant="destructive"`) hướng dẫn kiểm tra mạng hoặc biến môi trường |
