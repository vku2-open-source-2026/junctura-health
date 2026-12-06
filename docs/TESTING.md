<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Kiểm thử Junctura Health

Chạy các lệnh sau ở gốc repo với [Node.js 24](../.node-version).

| Lệnh | Phạm vi và điều kiện |
| --- | --- |
| `npm run check` | Kiểm tra cú pháp JavaScript, SPDX, tệp giấy phép và metadata gói trong checkout Git. |
| `npm test` | Kiểm hợp đồng, pack, BPMN, lược đồ, manifest Suite, dữ liệu mẫu, logic demo và Cổng Health cũ. Bài kiểm cổng cũ cần mở HTTP trên loopback. |
| `npm run check:reuse` | Kiểm metadata giấy phép theo REUSE 3.3. Cài công cụ bằng `python3 -m pip install -r requirements-reuse.txt`. [Cấu hình REUSE](../REUSE.toml) · [Phụ thuộc bên thứ ba](../THIRD-PARTY.md) |
| `npm run seed:check` | So sánh dữ liệu mẫu đã lưu với đầu ra của bộ sinh. |
| `npm run demo:seed -- --dry-run` | In số bản ghi dự kiến nạp, chạy ngoại tuyến. |
| `npm run ui:install`, `npm run ui:build` | Cài phụ thuộc theo lockfile và build thư viện giao diện. |
| `npm run ui:test` | Kiểm thành phần, khả năng tiếp cận và độ tương phản sau khi cài phụ thuộc UI. |
| `npm run ui:preview` | Mở trang xem thử thành phần giao diện tại <http://127.0.0.1:5190> sau khi cài phụ thuộc UI. |
| `npm run acceptance:suite:self-check` | Kiểm manifest, Compose và dữ liệu đầu vào nghiệm thu ngoại tuyến. |
| `npm run acceptance:suite` | Nghiệm thu mức 3 trên host có Docker, đủ checkout và cấu hình theo [hướng dẫn nghiệm thu](SUITE-ACCEPTANCE.md#cách-chạy). |

[Workflow CI](../.github/workflows/ci.yml) chạy các bài kiểm mã, REUSE, Node.js và UI trên Pull Request vào `main`. Xem [hướng dẫn kiểm bản phát hành](VERIFY-RELEASE.md) để kiểm checksum, thử từ archive mã nguồn và chuẩn bị checkout DX-OS, Workspace cho các bài đối chiếu.
