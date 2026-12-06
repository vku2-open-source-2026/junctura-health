<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Cấu hình Junctura Health

Lấy phiên bản các thành phần từ [manifest Suite](../suite.json). Xem [hướng dẫn Suite](SUITE.md#tệp-môi-trường-riêng) để chuẩn bị sáu tệp môi trường riêng, cấu hình đăng nhập Workspace và tra mặc định cho các cổng, đường dẫn, thư mục định danh demo. Suite lấy các biến nội suy từ môi trường của Compose, còn từng dịch vụ đọc tệp riêng.

## Đổi vị trí checkout

| Biến Compose tùy chọn | Mặc định | Khi cần đổi |
| --- | --- | --- |
| `WORKSPACE_CADDYFILE` | `../junctura-workspace/Caddyfile` | Đặt đường dẫn tệp Caddy khi dùng checkout Workspace ở vị trí khác. |
| `CLINIC_DIR`, `HOSPITAL_DIR`, `MYHEALTH_DIR`, `PHARMACY_DIR`, `INSURANCE_DIR` | `../junctura-<tên-app>` | Trỏ tới checkout dùng để build ứng dụng tương ứng. |

Xem cấu hình gắn tệp và thư mục tại [compose.suite.yaml](../compose.suite.yaml).

## Demo và đối chiếu repo

- [Hướng dẫn demo](../demo/README.md) mô tả `JUNCTURA_DXOS_DIR` để tìm checkout Core, `DEMO_PASSWORD` để đặt mật khẩu demo và cách cấu hình PKI cùng `C4A_ENABLED=true` ở Core trước khi gọi năng lực. Giữ thông tin xác thực trong các tệp riêng trên máy triển khai.
- [Hướng dẫn kiểm bản phát hành](VERIFY-RELEASE.md#đối-chiếu-hợp-đồng-và-pack-với-các-repo-liên-quan) mô tả cách đặt `JUNCTURA_DXOS_DIR` và `JUNCTURA_WORKSPACE_DIR` cho các bài kiểm đối chiếu.
- Bài kiểm pack tìm Workspace trong `.junctura-workspace` rồi `../junctura-workspace`. Khi đặt `JUNCTURA_WORKSPACE_DIR`, bài kiểm thất bại nếu checkout hoặc phụ thuộc backend bị thiếu.
