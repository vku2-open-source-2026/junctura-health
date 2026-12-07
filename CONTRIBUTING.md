<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Đóng góp cho Junctura Health

## Quy trình

1. Mở một Issue hoặc nhận xử lý Issue có sẵn.
2. Tạo nhánh từ `main` và đặt tên theo một trong các mẫu: `feat/<việc>`, `fix/<việc>`, `docs/<việc>` hoặc `chore/<việc>`.
3. Viết thông điệp commit theo [Conventional Commits](https://www.conventionalcommits.org/), với tiền tố `feat:`, `fix:`, `docs:`, `chore:` hoặc `test:`.
4. Trước khi push, chạy `npm run check`, `npm run check:reuse` và `npm test`.
5. Mở Pull Request vào `main`. Viết tiêu đề bằng tiếng Anh theo Conventional Commits và viết mô tả bằng tiếng Việt theo mẫu. Pull Request cần qua CI và được một người khác duyệt.

## Quy tắc bắt buộc

- Đặt header SPDX ở đầu mỗi file nguồn. Dùng cú pháp chú thích của file.

  <!-- REUSE-IgnoreStart -->
  ```js
  // SPDX-FileCopyrightText: 2026 Junctura Contributors
  // SPDX-License-Identifier: Apache-2.0
  ```
  <!-- REUSE-IgnoreEnd -->

  Với file không hỗ trợ chú thích (như JSON hoặc file dữ liệu), khai báo trong `REUSE.toml`.
- Không chép thư viện vào repo. Khai báo thư viện trong `package.json` và commit lockfile. Không commit `node_modules/`.
- Làm giao diện theo [docs/DESIGN.md](docs/DESIGN.md). Dùng thành phần chung cho mọi màn hình y tế và tuân thủ quy tắc an toàn hiển thị. Làm tính năng của từng app theo [docs/APPS.md](docs/APPS.md).
- Không dùng dữ liệu người bệnh thật. Chỉ dùng dữ liệu giả lập.
- Không commit thông tin bí mật như `.env`, khóa hay token. Dùng `.env.example` để mô tả các biến môi trường.
- Ghi thay đổi đáng chú ý vào mục `Unreleased` của `CHANGELOG.md`.
- Báo riêng các lỗ hổng bảo mật theo [SECURITY.md](SECURITY.md). Không mở Issue công khai về lỗ hổng. Ai tham gia dự án cũng cần tuân thủ [Quy tắc ứng xử](CODE_OF_CONDUCT.md).

## Lưu ý khi chạy `npm run check:reuse`

Công cụ `reuse` (6.2.0) dựa vào 2048 byte đầu để đoán bảng mã của file. Nếu phần đầu file có nhiều tiếng Việt, như trong README hoặc các file tài liệu khác, công cụ đôi khi đoán sai và báo thiếu header SPDX dù header vẫn còn.

Giữ nguyên header. Thêm một dấu cách ở cuối dòng chú thích SPDX hoặc chèn vài ký tự ASCII vào phần đầu file, rồi chạy lại.
