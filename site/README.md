<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Trang giới thiệu Junctura Health

Trang tĩnh một tệp, phục vụ tại `health.junctura.studio`: giới thiệu ngắn và dẫn tới năm ứng dụng Tầng 3 (Clinic, Hospital, Pharmacy, Insurance, MyHealth), kèm liên kết sang Junctura Workspace (Tầng 2) và Junctura (Tầng 1). Trang không đăng nhập, không gọi API và không chứa dữ liệu.

Triển khai bằng Caddy hệ thống:

```caddyfile
health.junctura.studio {
	root * /srv/junctura-health
	file_server
}
```

```bash
sudo install -D -m 0644 site/index.html /srv/junctura-health/index.html
```

## Kiểm tra trước buổi demo

1. Trên host Workspace, dùng môi trường vận hành của đúng tenant và client Workspace. Trong repo `junctura-workspace`, chạy `node scripts/pack-install.mjs --list` để xem bản đang được chọn. So phiên bản và mã băm với dòng `Serving` lúc Workspace API khởi động. Dùng `node scripts/pack-install.mjs ../junctura-health/pack --dry-run` để kiểm tra gói trước khi cập nhật. Nếu cần cập nhật, cài bằng cùng lệnh bỏ `--dry-run`, chọn bằng `node scripts/pack-install.mjs ../junctura-health/pack --select`, rồi khởi động lại Workspace API với đúng thư mục pack. Kiểm tra `GET /api/cases/options` dưới phiên vai trạm y tế thấy `chuyentuyen` và đơn vị nhận. Log `Workspace case service` chỉ ra bước lỗi khi đọc bản cài, đối chiếu bản được chọn hoặc xác thực phiên ủy quyền.
2. Dùng cấu hình kịch bản Health và tệp tài khoản Workspace riêng của buổi demo để tạo một ca chờ tại mỗi bước. `--state` nhận định dạng của `scripts/acceptance-setup.mjs`, gồm ba bước và thông tin vai gửi. `--users` đi kèm `app-health.json` trong cùng thư mục riêng, với client và địa chỉ chuyển hướng đã đăng ký cho Workspace. Chạy lại với cùng `--label` để giữ ca đang chờ đúng bước và thay ca đã đi tiếp.

   ```sh
   node scripts/acceptance-run.mjs --phase seed-demo --base https://workspace.junctura.studio \
     --state "$DEMO_PRIVATE/state-health.json" --users "$DEMO_PRIVATE/users.json" \
     --evidence "$DEMO_PRIVATE" --label rehearsal
   ```

3. Tách profile cho bốn vai Workspace, các vai Clinic, Hospital, Pharmacy, Insurance, từng người bệnh dùng để thử và giám khảo khi cần mở song song. Đi hết một ca Workspace từ màn mở hồ sơ. Mở từng ca dự phòng trong `demo-rehearsal.json` bằng đúng vai. Kiểm tra An và Bình vào được `Tổng quan` và link `Đồng thuận` chạy từ profile chưa đăng nhập. Dùng đồng thuận còn hiệu lực của An, đúng ứng dụng, năng lực và mục đích đã chọn trên MyHealth.
4. Tập hợp bộ mã từ các lượt đã kiểm tra. Với Hospital, dùng phiếu thật do Clinic tạo cho người bệnh giả lập đã liên kết, nhập mã Junctura và mã phiếu rồi kiểm tra phiếu trả về. Với Pharmacy, dùng mã đơn do `demo:seed` in theo tenant và mã người bệnh tương ứng. Chỉ ghi vào bộ mã khi UI báo `Đơn hợp lệ` và `Chưa phát`. Với Insurance, chọn hồ sơ chờ khớp mã, người bệnh và số tiền với chi phí Hospital, sau đó bấm `Đối chiếu ngay` và kiểm tra kết quả `Khớp`. Nếu gọi năng lực lỗi, đối chiếu cấu hình PKI/C4A, grant, đồng thuận và phạm vi đơn vị Hospital trước khi thử lại. Dùng kết quả đã kiểm tra trên ứng dụng để chốt mã, kể cả khi seed trả thành công.
5. Ghi kèm mã hồ sơ Workspace hoặc mã đối tượng thực sự tìm được trong `Lịch sử thao tác`, tên sự kiện và khoảng thời gian. Kiểm quyền Console của tài khoản Sở Y tế. Khi cần trình diễn duyệt, thử riêng SSO và mã xác thực với tài khoản quản trị được phân công. Chia sẻ bộ mã giả lập cùng hướng dẫn theo vai qua kênh nội bộ. Giữ mật khẩu và mã xác thực ngoài tài liệu công khai.
