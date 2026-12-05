<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Thành phần bên thứ ba

Junctura Health phát hành theo [Apache License 2.0](LICENSE). Tài liệu này liệt kê những gì dự án dùng nhưng không phải do dự án viết, kèm giấy phép. **Không có mã nguồn bên thứ ba nào được chép vào repo**: thư viện được khai trong `package.json`, khóa phiên bản bằng `package-lock.json` và cài từ registry bằng `npm ci`.

Danh sách lấy từ trường `license` trong lockfile, ở phiên bản hiện tại. Khi thêm hoặc nâng cấp thư viện, cập nhật lại tài liệu này.

## 1. Gói do dự án phát hành

| Gói | Thư mục | Phụ thuộc bên thứ ba khi chạy | Giấy phép |
| --- | --- | --- | --- |
| [`@junctura/health-contracts`](https://www.npmjs.com/package/@junctura/health-contracts) | `contracts/` | Không | Apache-2.0 |
| [`@junctura/health-ui`](https://www.npmjs.com/package/@junctura/health-ui) | `ui/` | Có, xem mục 2 | Apache-2.0 |
| Bộ sinh dữ liệu mẫu, công cụ dựng demo | `seed/`, `demo/` | Không (chỉ module có sẵn của Node.js 24) | Apache-2.0 |

## 2. Thư viện của `@junctura/health-ui`

Đây là phụ thuộc đi cùng gói khi người dùng cài.

| Gói | Phiên bản | Giấy phép | Dùng để |
| --- | --- | --- | --- |
| react, react-dom | ^19 (peer dependency, người dùng gói tự cài) | MIT | Dựng giao diện |
| lucide-react | 1.71.0 | ISC | Biểu tượng |
| @fontsource-variable/inter | 5.3.0 | OFL-1.1 | Phông chữ Inter |
| @fontsource-variable/jetbrains-mono | 5.3.0 | OFL-1.1 | Phông chữ JetBrains Mono |
| @types/react, csstype | 19.3.0 / 3.2.3 | MIT | Kiểu TypeScript đi kèm |

**Phông chữ.** Inter và JetBrains Mono được phát hành theo [SIL Open Font License 1.1](https://openfontlicense.org/), cho phép dùng và phân phối kèm phần mềm. Phông là phụ thuộc thường, không nhúng sẵn vào gói và không bị sửa đổi.

## 3. Portal cũ

[`portal/package-lock.json`](portal/package-lock.json) khóa React, React DOM, `lucide-react` `1.76.0`, Inter và JetBrains Mono `5.3.0`. React và React DOM dùng MIT, `lucide-react` dùng ISC, hai phông dùng OFL-1.1. Bản build của portal giữ toàn văn OFL trong `portal/dist/notices/`.

[`portal/server/package-lock.json`](portal/server/package-lock.json) khóa `@junctura/server-client` `0.1.0` theo Apache-2.0. Workspace là cổng nghiệp vụ hiện tại của Suite.

## 4. Công cụ phát triển (không phân phối)

Chỉ dùng khi build và kiểm thử thư viện giao diện: TypeScript, Vite, Vitest, Testing Library, jsdom, Tailwind CSS, các công cụ đi kèm và phụ thuộc của chúng (khoảng 240 gói).

| Giấy phép | Số gói |
| --- | --- |
| MIT | 206 |
| ISC | 8 |
| MPL-2.0 | 13 |
| Apache-2.0 | 6 |
| BSD-2-Clause, BSD-3-Clause | 2 + 2 |
| MIT-0, 0BSD | 1 + 1 |
| CC-BY-4.0 | 1 |

Các gói MPL-2.0 là công cụ biên dịch (như `lightningcss`), dùng nguyên bản, không sửa và không đóng vào sản phẩm. Gói CC-BY-4.0 là dữ liệu trình duyệt hỗ trợ (`caniuse-lite`), chỉ dùng lúc build.

## 5. Dữ liệu và chuẩn mã

| Dữ liệu | Nguồn | Ghi chú |
| --- | --- | --- |
| Hồ sơ người bệnh mẫu (`seed/data/`) | Do bộ sinh `seed/generate.mjs` của dự án tạo ra từ bảng từ vựng nhóm tự viết | **Giả lập hoàn toàn**, không mô tả người thật |
| Chẩn đoán mẫu | [`seed/catalog/diagnoses.json`](seed/catalog/diagnoses.json) | Nhãn tiếng Việt và mã `DEMO-` do Junctura soạn, Apache-2.0 |
| Mã vắc xin | CVX | Chỉ dùng mã trong dữ liệu giả lập |

## Thông báo đi cùng bản web

Bản build phục vụ `/notices/THIRD-PARTY-NOTICES.txt`, kèm toàn văn OFL ở hai thư mục phông dưới `portal/dist/notices/`. Các tệp lấy từ phiên bản phụ thuộc trong lockfile và đi cùng tài sản trình duyệt.

Bộ sinh sử dụng thuật toán `sfc32` của Chris Doty-Humphrey trong [PractRand](https://sourceforge.net/projects/pracrand/) (public domain). Có thể đối chiếu [bản JavaScript được công bố dưới dạng public domain](https://github.com/bryc/code/blob/master/jshash/PRNGs.md#sfc32).
