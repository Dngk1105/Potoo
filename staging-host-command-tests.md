# Test host commands trên staging

Hướng dẫn tiếp tục test K4-05 sau phiên ngày 2026-12-02. Kết quả và việc còn lại của Gói 4 nằm trong `docs/modules/server-api/BUILD-TRACK.md`.

## Phạm vi và an toàn

- Dùng `https://potoo-staging.vercel.app`, hai tài khoản test A và B. A là host ban đầu; B là member.
- Test bằng API và LiveKit client trực tiếp, không kiểm tra nút trong lobby hay adapter `RoomPort`.
- Tạo hai room test mới: room 1 cho chuyển host và kick; room 2 cho leave.
- `roomId` là UUID trả về từ `POST /api/rooms`, không phải PIN hoặc LiveKit room ID bắt đầu bằng `RM_`.
- Không gửi token, cookie, key, header xác thực, log LiveKit đầy đủ hoặc URL có thông tin xác thực. Chỉ chia sẻ status, mã lỗi và kết luận.
- Gặp `503` khi kick hoặc end: DB có thể đã thay đổi; không giả định thao tác chưa xảy ra. Kiểm tra trạng thái trước khi thử tiếp.

## 1. Chuẩn bị thư viện local

Mở terminal PowerShell trong repo và chạy:

```powershell
node -e "require('http').createServer((q,s)=>{s.setHeader('Content-Type','text/javascript');require('fs').createReadStream('node_modules/livekit-client/dist/livekit-client.umd.js').on('error',()=>{s.statusCode=500;s.end()}).pipe(s)}).listen(8765,'127.0.0.1',()=>console.log('LiveKit client: http://127.0.0.1:8765'))"
```

Giữ terminal mở. Server chỉ nghe trên máy local. Hai browser/profile chạy trên cùng máy và đăng nhập hai tài khoản khác nhau. Dừng server bằng Ctrl+C sau khi xong. Nếu cổng bận hoặc không có file thư viện, dừng và xử lý lỗi; không tắt cơ chế bảo vệ browser.

## 2. Tạo và kết nối room test

### 2.1. A tạo room

Trong Console của browser A:

```js
window.testRoom = await fetch('/api/rooms', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: '{}',
}).then(async (res) => ({ status: res.status, ...(await res.json()) }));
console.log(testRoom);
```

Kỳ vọng HTTP `201`, có `roomId` và `pin`.

### 2.2. B join room

Trong Console của browser B, thay `PIN_MOI` bằng PIN từ A; giữ số `0` ở đầu:

```js
window.joinResult = await fetch('/api/rooms/join', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ pin: 'PIN_MOI' }),
}).then(async (res) => ({ status: res.status, ...(await res.json()) }));
console.log(joinResult);
```

Kỳ vọng HTTP `200` và `roomId` giống A.

### 2.3. Cả hai kết nối LiveKit

Trong Console của **mỗi browser**, thay `ROOM_UUID_MOI` bằng UUID room vừa tạo:

```js
(async () => {
  window.testRoomId = 'ROOM_UUID_MOI';
  if (!window.LivekitClient) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'http://127.0.0.1:8765';
      script.onload = resolve;
      script.onerror = () => reject(new Error('Không tải được LiveKit client local'));
      document.head.appendChild(script);
    });
  }
  const res = await fetch(`/api/rooms/${testRoomId}/livekit-token`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  const credentials = await res.json();
  if (!res.ok || !credentials.url || !credentials.token) {
    console.log('Token:', res.status, credentials.error?.code);
    return;
  }
  window.lkTestRoom = new LivekitClient.Room();
  lkTestRoom.on(LivekitClient.RoomEvent.ParticipantConnected, () => console.log('Participant khác đã kết nối.'));
  lkTestRoom.on(LivekitClient.RoomEvent.ParticipantDisconnected, () => console.log('Participant khác đã rời.'));
  lkTestRoom.on(LivekitClient.RoomEvent.Disconnected, () => console.log('Client này đã ngắt LiveKit.'));
  await lkTestRoom.connect(credentials.url, credentials.token);
  console.log('Kết nối thành công. Role:', credentials.role);
})().catch((err) => console.error('Lỗi kết nối:', err.message));
```

Kỳ vọng A là `host`, B là `member`. Ở mỗi browser, chạy `console.log(lkTestRoom.remoteParticipants.size)`; kỳ vọng `1`. Không in `credentials` hoặc toàn bộ `lkTestRoom`.

## 3. Room 1: chuyển host A → B

Giữ cả hai client kết nối. Các lệnh dưới lấy identity của participant duy nhất còn lại; dừng nếu có nhiều hơn một participant khác.

### 3.1. B thử chuyển host

Trong browser B:

```js
(async () => {
  const others = [...lkTestRoom.remoteParticipants.values()];
  if (others.length !== 1) return console.log('Cần đúng 1 participant khác; dừng test.');
  const res = await fetch(`/api/rooms/${testRoomId}/host`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: others[0].identity }),
  });
  const body = await res.json();
  console.log('Member chuyển host:', res.status, body.error?.code);
})();
```

Kỳ vọng `403 FORBIDDEN`.

### 3.2. A chuyển host cho B

Chạy cùng đoạn ở mục 3.1 trong **browser A**. Kỳ vọng `200`.

### 3.3. Kiểm tra role từ token route

Chạy ở cả A và B:

```js
(async () => {
  const res = await fetch(`/api/rooms/${testRoomId}/livekit-token`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  const body = await res.json();
  console.log('HTTP:', res.status, '| Role:', body.role, '| Lỗi:', body.error?.code);
})();
```

Kỳ vọng A `member`, B `host`.

### 3.4. Kiểm tra participant attribute

Chạy ở cả A và B:

```js
console.log('Role của mình:', lkTestRoom.localParticipant.attributes?.role);
console.log('Role participant khác:', [...lkTestRoom.remoteParticipants.values()].map((p) => p.attributes?.role));
```

Kỳ vọng A thấy `member` / `['host']`; B thấy `host` / `['member']`. Đợi vài giây và kiểm tra lại nếu attribute chưa cập nhật. Nếu vẫn sai, dừng trước test kick.

**Lệch code/docs:** `docs/modules/server-api/api.md` mô tả route trả `200` sau khi đồng bộ role, nhưng `app/api/rooms/host-command.ts` dùng `Promise.allSettled` và có thể trả `200` khi cập nhật attribute thất bại. Cần kiểm tra cả token role và attribute; không dựa riêng vào HTTP `200`.

## 4. Room 1: B kick A

Chỉ tiếp tục khi B là host, A là member và cả hai đang kết nối.

### 4.1. A thử kick B

Trong browser A:

```js
(async () => {
  const others = [...lkTestRoom.remoteParticipants.values()];
  if (others.length !== 1) return console.log('Cần đúng 1 participant khác; dừng test.');
  const res = await fetch(`/api/rooms/${testRoomId}/kick`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: others[0].identity }),
  });
  const body = await res.json();
  console.log('Kick:', res.status, '| kicked:', body.kicked, '| lỗi:', body.error?.code);
})();
```

Kỳ vọng `403 FORBIDDEN`.

### 4.2. B kick A

Chạy cùng đoạn ở mục 4.1 trong **browser B**. Kỳ vọng HTTP `200`, `kicked: true`; A báo bị ngắt và B báo participant đã rời.

Trong browser A, chạy lại lệnh token ở mục 3.3; kỳ vọng `403 FORBIDDEN`. Điều này chỉ kiểm tra không cấp token mới, không chứng minh token cũ bị thu hồi tức thì.

### 4.3. B kết thúc room 1

Trong browser B:

```js
(async () => {
  const res = await fetch(`/api/rooms/${testRoomId}/end`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  const body = await res.json();
  console.log('Kết thúc room:', res.status, body.status ?? body.error?.code);
})();
```

Kỳ vọng `200 ended`.

## 5. Room 2: leave

Lặp lại mục 2 để tạo và kết nối room 2. Xác nhận A là host, B là member và mỗi browser thấy một participant khác.

### 5.1. A thử leave

Trong browser A:

```js
(async () => {
  const res = await fetch(`/api/rooms/${testRoomId}/leave`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  const body = await res.json();
  console.log('Leave:', res.status, '| left:', body.left, '| lỗi:', body.error?.code);
})();
```

Kỳ vọng `409 CONFLICT`: host cần chuyển host trước khi dùng route leave.

### 5.2. B leave

Chạy cùng đoạn ở mục 5.1 trong browser B. Kỳ vọng `200`, `left: true`. Sau đó B chạy lại lệnh token ở mục 3.3; kỳ vọng `403 FORBIDDEN`.

Quan sát B có bị ngắt và A có thấy participant rời không. Route leave có thể trả `200` ngay cả khi lời gọi ngắt LiveKit thất bại, nên ghi riêng kết quả membership và kết quả ngắt. Nếu B còn kết nối, ghi nhận rồi chủ động chạy `await lkTestRoom.disconnect()` ở B.

### 5.3. Kết thúc room 2

Trong browser A, chạy lệnh `/end` ở mục 4.3. Kỳ vọng `200 ended`. Dừng server local bằng Ctrl+C.

## 6. Mẫu ghi kết quả

```text
Ngày, giờ, múi giờ và commit staging: ...
Chuyển host: member thử ...; host chuyển ...; token role A/B ...; attribute A/B ...
Kick: member thử ...; host kick ...; member bị ngắt ...; token mới ...
Leave: host thử ...; member leave ...; member bị ngắt ...; token mới ...
Kết thúc room test: room 1 ...; room 2 ...
Lỗi hoặc việc cần kiểm tra tiếp: ...
```
