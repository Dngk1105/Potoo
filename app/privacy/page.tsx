import type { Metadata } from "next";
import { readContactEmail } from "@/core/config";

// Privacy policy linked from the Google OAuth consent screen. Keep it in sync with
// docs/design/database.md (storage, cleanup) and docs/design/permissions.md (who sees a strip).
export const metadata: Metadata = {
  title: "Chính sách quyền riêng tư · Phô tô bút",
  description: "Phô tô bút thu thập dữ liệu gì, dùng vào việc gì và giữ trong bao lâu.",
};

const H2 = "mt-8 mb-2 font-display text-xl";
const LIST = "list-disc space-y-1 pl-6";
const ISSUES = "https://github.com/Dngk1105/Potoo/issues";

function Contact() {
  const email = readContactEmail();
  if (email)
    return (
      <p>
        Muốn xoá tài khoản và dữ liệu, hoặc có câu hỏi về trang này: gửi email tới{" "}
        <a className="text-primary underline" href={`mailto:${email}`}>
          {email}
        </a>
        . Nhóm xử lý trong vòng 7 ngày.
      </p>
    );
  return (
    <p>
      Muốn xoá tài khoản và dữ liệu, hoặc có câu hỏi về trang này: mở issue tại{" "}
      <a className="text-primary underline" href={ISSUES}>
        github.com/Dngk1105/Potoo/issues
      </a>
      . Issue ai cũng đọc được, nên đừng ghi email hay ảnh của bạn vào đó; nhóm sẽ hỏi riêng. Nhóm
      xử lý trong vòng 7 ngày.
    </p>
  );
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 leading-relaxed">
      <h1 className="mb-2 font-display text-3xl">Chính sách quyền riêng tư</h1>
      <p className="mb-8 text-sm text-muted-foreground">Cập nhật ngày 21/12/2026</p>

      <p className="mb-6">
        Phô tô bút (tên cũ: Potoo) là photobooth online cho nhóm bạn, do một nhóm 5 sinh viên làm
        cho đồ án môn học. Trang này nói app thu thập dữ liệu gì, dùng vào việc gì và giữ trong bao
        lâu.
      </p>

      <h2 className={H2}>1. Dữ liệu thu thập</h2>
      <ul className={LIST}>
        <li>Email, tên hiển thị và ảnh đại diện của tài khoản Google bạn dùng để đăng nhập.</li>
        <li>
          Ảnh bạn chụp trong room (shot), strip ghép từ các shot đó, vị trí khuôn mặt trong ảnh.
        </li>
        <li>Frame bạn tự tải lên.</li>
        <li>
          Số liệu hiệu năng khi bạn đăng nhập, như thời gian tải trang, kết nối và upload. Số liệu
          không chứa ảnh, video, âm thanh hoặc ID tài khoản, room và session.
        </li>
        <li>ID tài khoản được giữ riêng để giới hạn số lần gửi số liệu hiệu năng.</li>
        <li>
          Mã giả danh tạo từ session và round được dùng để không đếm trùng. Người có quyền quản trị
          và dữ liệu gốc có thể đối chiếu mã này với session.
        </li>
      </ul>

      <h2 className={H2}>2. Dùng vào việc gì</h2>
      <ul className={LIST}>
        <li>Đăng nhập và hiện tên của bạn cho người cùng room.</li>
        <li>Ghép ảnh thành strip, gắn phụ kiện theo khuôn mặt, tách nền.</li>
        <li>Đo tốc độ và độ ổn định của app để tìm và sửa lỗi hiệu năng.</li>
        <li>Không bán dữ liệu, không chạy quảng cáo, không dùng vào việc khác.</li>
      </ul>

      <h2 className={H2}>3. Video call</h2>
      <p>
        Video trong room truyền trực tiếp giữa các thành viên qua LiveKit Cloud. Phô tô bút không
        ghi lại video. Nếu bạn tự bật &ldquo;Xử lý ảnh trên server&rdquo;, video của bạn được gửi
        tới một máy của nhóm để tách nền rồi gửi lại room; máy đó không lưu video.
      </p>

      <h2 className={H2}>4. Lưu ở đâu, giữ bao lâu</h2>
      <ul className={LIST}>
        <li>
          Dữ liệu và ảnh lưu trên Supabase, máy chủ ở Singapore, trong kho riêng tư. Web chạy trên
          Vercel.
        </li>
        <li>
          Số liệu hiệu năng và mã giả danh được dọn khi đủ 7 ngày. Job chạy mỗi giờ; nếu job trễ
          hoặc lỗi, dữ liệu có thể được xoá muộn hơn. ID tài khoản dùng để giới hạn tần suất gửi
          được dọn khi không còn cần thiết. Chỉ quản trị có thể xem dữ liệu này.
        </li>
        <li>Strip chưa lưu bị xoá sau khi room kết thúc 24 giờ, cùng các shot của nó.</li>
        <li>
          Strip đã lưu, và các shot trong đó, được giữ cho tới khi mọi người đã lưu đều xoá bản của
          mình.
        </li>
      </ul>

      <h2 className={H2}>5. Ai xem được ảnh của bạn</h2>
      <p>
        Chỉ những người có mặt trong strip xem, lưu và tải được strip đó. App không có link chia sẻ
        công khai. Ai đã tải ảnh về máy thì có thể gửi ảnh đó đi nơi khác.
      </p>

      <h2 className={H2}>6. Xoá dữ liệu và liên hệ</h2>
      <p className="mb-3">
        Tự xoá một strip: mở strip đó trong Gallery rồi bấm Xoá. Việc này chỉ xoá bản của bạn; bản
        của những người khác trong strip vẫn còn.
      </p>
      <Contact />
    </main>
  );
}
