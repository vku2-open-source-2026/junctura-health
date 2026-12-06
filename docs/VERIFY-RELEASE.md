<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Kiểm tra bản phát hành Junctura Health

## Kiểm checksum và thử từ archive

Chuẩn bị Node.js 24 và lấy archive mã nguồn cùng tệp `.sha256` tương ứng trên [GitHub Releases](https://github.com/vku2-open-source-2026/junctura-health/releases). Ví dụ dưới đây dùng tên tệp của bản `0.6.0` theo quy ước của workflow phát hành. Chạy trong thư mục chứa hai tệp tải về.

```bash
sha256sum -c junctura-health-0.6.0.tar.gz.sha256
```

Khi checksum báo `OK`, giải nén và chạy bộ kiểm thử cùng kiểm tra dữ liệu mẫu.

```bash
tar -xzf junctura-health-0.6.0.tar.gz
cd junctura-health-0.6.0
npm test
npm run seed:check
```

`npm run check` cần checkout Git để liệt kê tệp. Hai lệnh kiểm trên chạy được từ archive.

## Đối chiếu hợp đồng và pack với các repo liên quan

`npm test` tự tìm checkout DX-OS và Workspace cạnh repo Health hoặc trong các thư mục kiểm thử CI `.junctura-dxos` và `.junctura-workspace`. Khi tìm thấy DX-OS, bộ kiểm thử đối chiếu manifest hợp đồng và BPMN với bộ xác thực của Core. Các bài kiểm pack qua Workspace cần có thêm phụ thuộc backend Workspace. Nếu thiếu checkout hoặc phụ thuộc Workspace và không đặt đường dẫn tường minh thì các bài tương ứng sẽ được bỏ qua.

Để kiểm bản Suite đã phát hành, đặt `JUNCTURA_DXOS_DIR` và `JUNCTURA_WORKSPACE_DIR` tới các checkout theo [phiên bản trong manifest Suite](../suite.json). CI của Health dùng các revision được ghi riêng trong [workflow CI](../.github/workflows/ci.yml). Trong lệnh sau, thay hai đường dẫn mẫu bằng đường dẫn tuyệt đối của checkout cần kiểm.

```bash
export JUNCTURA_DXOS_DIR=/path/to/junctura-dxos
export JUNCTURA_WORKSPACE_DIR=/path/to/junctura-workspace
npm --prefix "$JUNCTURA_WORKSPACE_DIR/server" ci
npm test
```

Đọc [hướng dẫn Suite](SUITE.md) để dựng bộ từ các bản đã ghim, và [tài liệu nghiệm thu](SUITE-ACCEPTANCE.md) để kiểm luồng liên thông.
