<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<div align="center">

<img src="docs/assets/logo.svg" alt="Junctura" width="88" height="88">

# Junctura Health

Gói ngành Y tế của Junctura: hợp đồng năng lực, pack, lược đồ và thư viện giao diện để trạm y tế, bệnh viện, nhà thuốc và bảo hiểm trao đổi dữ liệu người bệnh theo chuẩn HL7 FHIR R4, chỉ chia sẻ phần cần thiết khi người bệnh đồng ý.

[![Checks](https://github.com/vku2-open-source-2026/junctura-health/actions/workflows/ci.yml/badge.svg)](https://github.com/vku2-open-source-2026/junctura-health/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@junctura/health-contracts?label=health-contracts&color=176B80)](https://www.npmjs.com/package/@junctura/health-contracts)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![REUSE compliant](https://img.shields.io/badge/REUSE-compliant-18877A.svg)](REUSE.toml)

[Giới thiệu](#giới-thiệu) · [Chuẩn FHIR](#chuẩn-fhir) · [Giao diện](#giao-diện) · [Kiến trúc](#kiến-trúc) · [Hợp đồng năng lực](#hợp-đồng-năng-lực) · [Bắt đầu nhanh](#bắt-đầu-nhanh) · [Tài liệu](#tài-liệu)

</div>

---

## Giới thiệu

Một người bệnh khám ở trạm y tế xã rồi được chuyển lên bệnh viện. Giấy chuyển tuyến đi bằng tay. Bệnh viện hỏi lại tiền sử, dị ứng và tiêm chủng. Nhà thuốc không biết người bệnh dị ứng với thuốc nào trong đơn. Bảo hiểm phải xin cả hồ sơ để kiểm tra một khoản chi. Dữ liệu nằm rải rác, hoặc bị chia sẻ nhiều hơn mức cần.

Junctura Health giải quyết việc này bằng một gói ngành. Gói không phải một tầng trong mô hình ba tầng của Junctura. Gói cấp pack cho Tầng 2 và cấp hợp đồng, chuẩn FHIR và thư viện giao diện cho các ứng dụng Tầng 3.

- Tầng 1 là [Junctura DX-OS](https://github.com/vku2-open-source-2026/junctura-dxos), lõi dùng chung cho mọi ngành. DX-OS quản lý định danh, đồng thuận, vé gọi, bản ghi, lưu trữ, quy trình và nhật ký, và có Console quản trị. Tầng này không có từ vựng y tế.
- Tầng 2 là [Junctura Workspace](https://github.com/vku2-open-source-2026/junctura-workspace). Workspace đọc loại hồ sơ, biểu mẫu và quy trình từ pack Y tế đã cài. Nhân viên các cơ sở xử lý chuyển tuyến, xác minh đơn thuốc và xác minh chi phí ở đây, còn Sở Y tế theo dõi hồ sơ đang chờ ở đâu.
- Tầng 3 là sáu ứng dụng: Clinic, Bệnh viện A, Bệnh viện B, Pharmacy, Insurance và MyHealth. Ứng dụng làm việc với dữ liệu qua API Workspace. Khi cần dữ liệu của cơ sở khác, ứng dụng gọi một năng lực. Core kiểm tra đồng thuận, cấp vé dùng một lần và ghi nhật ký, rồi bên cung cấp đổi vé và trả phần dữ liệu tối thiểu theo hợp đồng. Các ứng dụng không gọi trực tiếp nhau.

Ứng dụng không dùng SQLite, không ghi tệp dữ liệu và không có volume dữ liệu. Mọi bản ghi nghiệp vụ nằm ở Tầng 1.

## Chuẩn FHIR

Dữ liệu y tế đi giữa các cơ sở trong gói này theo HL7 FHIR R4 (4.0.1). FHIR quy định các mẫu đơn gọi là resource, nhờ đó cơ sở nào cũng đọc cùng một dữ liệu theo cùng một cách. Gói dùng một tập resource và trường chọn lọc, chỉ giữ trường cần cho mục đích chia sẻ.

### Năng lực dùng FHIR

Năm trong tám năng lực dùng FHIR.

| Năng lực | Dữ liệu FHIR |
| --- | --- |
| `referral-summary` | Bundle: phiếu chuyển, lượt khám, chẩn đoán và thông tin đối chiếu người bệnh |
| `allergy-list` | Bundle: các dị ứng của người bệnh |
| `transfer-summary` | Bundle: hồ sơ chuyển viện giữa hai bệnh viện |
| `prescription-verify` | Bundle: đơn thuốc để nhà thuốc xác minh |
| `prescription-dispensed` | `MedicationDispense` ở đầu vào, báo lần phát thuốc |
| `pre-visit-summary`, `vaccination-history`, `claim-verify` | Không dùng FHIR |

Chín resource được dùng: `Patient`, `Organization`, `Encounter`, `Condition`, `AllergyIntolerance`, `ServiceRequest`, `MedicationRequest`, `MedicationDispense` và `Bundle`. Bảng từng resource và trường tiêu biểu nằm trong [docs/FHIR.md](docs/FHIR.md).

### Thư viện `@junctura/health-fhir`

Thư viện nằm ở [`contracts/fhir/`](contracts/fhir/README.md) và cho các ứng dụng dùng chung một cách dựng và đọc FHIR.

| Hàm | Việc làm |
| --- | --- |
| `buildPatient`, `buildBundle` | Dựng resource và Bundle theo danh sách trường đã chọn |
| `readBundle` | Đọc Bundle nhận về thành dữ liệu ứng dụng dùng được |
| `validateResource` | Kiểm resource theo lược đồ rút gọn của gói |
| `validateOfficial` | Kiểm resource theo lược đồ chính thức FHIR R4 |
| `getProfile` | Lấy danh sách trường đã chọn của một năng lực |
| `getDrugGroup`, `matchesDrugAllergy` | Tra nhóm thuốc và so khớp dị ứng thuốc |

Thuốc, chất gây dị ứng và chẩn đoán đi trong `CodeableConcept.text`. Dự án bỏ ATC và ICD-10 vì các danh mục này có bản quyền, nên mã HL7 chỉ còn dùng cho trạng thái lâm sàng, phân loại lượt khám và các trường tương tự. Nhóm thuốc để so khớp dị ứng do dự án tự biên soạn trong danh mục thuốc của Junctura.

### Kiểm tra ở ba nơi

1. Khi ghi bản ghi, ứng dụng kiểm resource trước khi gửi vào kho. Lược đồ collection ở Tầng 1 chặn tiếp dữ liệu sai theo các ràng buộc kho hỗ trợ.
2. Khi chia sẻ, Core kiểm cấu trúc bằng lược đồ do `buildManifest` chiếu từ hợp đồng. Ứng dụng kiểm sâu hơn bằng lược đồ FHIR đầy đủ lấy từ `getContract`, gồm loại resource, số lượng trong Bundle và mã HL7.
3. Khi chạy CI, `npm run check:fhir` kiểm ví dụ hợp đồng, resource mẫu và hệ mã HL7. Nếu đặt `FHIR_R4_SCHEMA`, lệnh còn đối chiếu đường dẫn, lược đồ sinh và dữ liệu mẫu với lược đồ R4 chính thức.

```sh
node scripts/fhir/generate-schemas.mjs /đường/dẫn/fhir.schema.json
FHIR_R4_SCHEMA=/đường/dẫn/fhir.schema.json npm run check:fhir
```

Danh sách trường nằm ở [`schemas/fhir/selection/`](schemas/fhir/SOURCE.md). Từ đó bộ sinh tạo hai lược đồ: bản trao đổi đầy đủ và bản lưu trữ rút gọn.

### Phần chưa dùng FHIR

Hai mươi bảy lược đồ bản ghi trong `schemas/` và ba quy trình BPMN hiện chưa theo FHIR. Insurance, đồng thuận của MyHealth và `health-record-view` cũng ngoài phạm vi FHIR. Hướng phát triển là một nguồn FHIR R4 duy nhất sinh ra cả lược đồ, quy trình, hợp đồng và giao diện, như hình dưới.

<p align="center">
  <a href="docs/images/fhir-target.svg"><img src="docs/images/fhir-target.svg" alt="Thiết kế đích: danh sách trường FHIR R4 trong schemas/fhir/selection đi qua bộ sinh lược đồ và thư viện health-fhir, rồi cấp lược đồ bản ghi, quy trình BPMN, hợp đồng năng lực và thư viện giao diện cho sáu ứng dụng Tầng 3 qua API Workspace" width="100%"></a>
</p>

HL7 công bố lược đồ FHIR R4 theo CC0 1.0, và FHIR là nhãn hiệu của HL7. Xem [nguồn và giấy phép dữ liệu](docs/NGUON-VA-GIAY-PHEP.md).

## Ai làm gì trong luồng này

| Bối cảnh | Ứng dụng | Thành phần Junctura giúp gì |
| --- | --- | --- |
| Sở Y tế | Junctura Workspace (Tầng 2) với pack Y tế | Điều phối hồ sơ liên thông giữa các cơ sở và duyệt quyền dùng hợp đồng trong Console |
| Trạm y tế xã | Clinic (Tầng 3) | Lưu hồ sơ ban đầu, quản lý tiêm chủng và lập phiếu chuyển tuyến. Chỉ trả lời khi người bệnh đồng ý |
| Hai bệnh viện | Bệnh viện A và B (Tầng 3) | Tiếp nhận chuyển tuyến kèm hồ sơ tóm tắt và cảnh báo dị ứng. Khi truy cập cấp cứu, bệnh viện ghi lý do để rà soát sau |
| Người bệnh | MyHealth (Tầng 3) | Cấp và thu hồi đồng thuận, xem ai đã truy cập dữ liệu của mình |
| Nhà thuốc | Pharmacy (Tầng 3) | Xác minh đơn thuốc và dị ứng trước khi phát |
| Bảo hiểm | Insurance (Tầng 3) | Xác minh chi phí chỉ bằng câu trả lời có hoặc không, không nhận hồ sơ |

`site/` là trang giới thiệu tĩnh tại `health.junctura.studio` và có liên kết tới các ứng dụng công khai (xem [site/README.md](site/README.md)).

## Tính năng

### Nguyên tắc cốt lõi

- Mỗi lần truy cập cần đồng thuận của người bệnh và phải đúng mục đích đã cho phép. Người bệnh thu hồi đồng thuận được bất cứ lúc nào.
- Bên cung cấp chỉ trả phần dữ liệu tối thiểu theo hợp đồng. Bảo hiểm chỉ nhận câu trả lời có hoặc không.
- Truy cập cấp cứu phải ghi lý do và được rà soát sau.
- Nhật ký ghi theo chuỗi băm nên không sửa lại được. Người bệnh xem được ai đã truy cập dữ liệu của mình.
- Khi danh sách dị ứng trống (trường `allergyState`), giao diện hiện "chưa ghi nhận" và không bao giờ hiện "không dị ứng".

### Trong repo này

- Pack Y tế ở [`pack/`](pack/README.md) gồm manifest, đơn vị mẫu và BPMN. Workspace cài pack này. Thư mục [`schemas/`](schemas/README.md) khai báo 27 lược đồ collection cho `/v2/data` của Tầng 1.
- Tám hợp đồng năng lực phát hành trên npm trong [`@junctura/health-contracts`](https://www.npmjs.com/package/@junctura/health-contracts), cùng thư viện FHIR trong `contracts/fhir/`.
- Sáu ứng dụng dùng chung thư viện giao diện React [`@junctura/health-ui`](https://www.npmjs.com/package/@junctura/health-ui), cũng phát hành trên npm.
- Ba quy trình BPMN dùng chung cho chuyển tuyến, xác minh đơn thuốc và xác minh chi phí nằm trong [`workflows/`](workflows/README.md). Bản đóng gói nằm trong `pack/workflows/`. Workspace cài gói, Tầng 1 chạy quy trình theo các chính sách bắt buộc của mình.
- Bộ sinh dữ liệu mẫu tạo 50 người bệnh giả lập ở Đà Nẵng, kèm bản FHIR của hai người bệnh An và Bình. Cùng seed luôn cho cùng kết quả.
- Công cụ dựng demo tạo 56 tài khoản, đăng ký sáu ứng dụng và cấp quyền gọi năng lực cho từng cơ sở.

## Giao diện

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/preview-1.png" alt="Năm ứng dụng trên một nền tảng"><br><sub>Năm ứng dụng trên một nền tảng</sub></td>
  </tr>
</table>

## Kiến trúc

<p align="center">
  <a href="docs/images/architecture.png"><img src="docs/images/architecture.png" alt="Gói ngành Y tế của Junctura: gói gồm pack, quy trình BPMN, lược đồ bản ghi, hợp đồng năng lực dùng FHIR R4 và thư viện giao diện. Pack được cài vào Workspace Tầng 2. Hợp đồng và thư viện giao diện cấp cho sáu ứng dụng Tầng 3. Chỉ Workspace đi xuống Tầng 1 qua SDK" width="100%"></a>
</p>

- Tầng 1, [junctura-dxos](https://github.com/vku2-open-source-2026/junctura-dxos): lưu dữ liệu, kiểm tra đồng thuận, cấp vé dùng một lần và ghi nhật ký.
- Tầng 2, [junctura-workspace](https://github.com/vku2-open-source-2026/junctura-workspace): đọc pack Y tế đã cài để hiển thị hồ sơ liên thông. Chỉ Workspace dùng `@junctura/server-client` để vào Gateway của Tầng 1. Workspace không lưu dữ liệu riêng.
- Tầng 3: Clinic, Bệnh viện A, Bệnh viện B, MyHealth, Pharmacy và Insurance, mỗi ứng dụng một repo riêng. Các ứng dụng làm việc qua API Workspace, không đọc cơ sở dữ liệu của nhau và không gọi trực tiếp nhau.
- Gói ngành, repo này: pack, lược đồ, hợp đồng, thư viện FHIR, thư viện giao diện, dữ liệu mẫu và công cụ demo.

Chi tiết: [Kiến trúc](docs/ARCHITECTURE.md) · [Thiết kế và an toàn hiển thị](docs/DESIGN.md) · [Mô hình ba tầng](https://github.com/vku2-open-source-2026/junctura-dxos/blob/main/docs/TIER_MODEL.md).

### Bên trong gói

| Thư mục | Nội dung |
| --- | --- |
| `contracts/` | Tám hợp đồng năng lực (`@junctura/health-contracts`) và `contracts/fhir/` (`@junctura/health-fhir`) |
| `pack/` | Pack `health` cho Workspace: nhóm, loại đơn vị, loại hồ sơ, biểu mẫu, BPMN |
| `schemas/` | 27 lược đồ collection cho bản ghi ở Tầng 1 (`/v2/data`) và `schemas/fhir/` (danh sách trường, lược đồ sinh) |
| `ui/` | Thư viện giao diện React `@junctura/health-ui` |
| `seed/`, `demo/` | Dữ liệu mẫu giả lập (có `seed/fhir/`) và công cụ dựng demo trên Tầng 1 |

### Một lần chia sẻ dữ liệu diễn ra thế nào

```mermaid
sequenceDiagram
  participant MH as MyHealth (người bệnh)
  participant H as Bệnh viện nhận (bên gọi)
  participant J as Junctura
  participant C as Clinic (bên cung cấp)
  MH->>J: Cấp đồng thuận (mục đích, thời hạn)
  H->>J: Xin vé gọi năng lực allergy-list
  J->>J: Kiểm tra đồng thuận, ghi nhật ký chuỗi băm
  J->>C: Chuyển lời gọi kèm vé dùng một lần
  C->>J: Đổi vé, kiểm tra mục đích và người bệnh
  C-->>J: Dữ liệu tối thiểu theo hợp đồng
  J-->>H: Kết quả
  MH->>J: Thu hồi đồng thuận
  H->>J: Gọi lại → bị từ chối
```

### Các repo trong bộ Junctura

| Repo | Vai trò |
| --- | --- |
| [junctura-dxos](https://github.com/vku2-open-source-2026/junctura-dxos) | Tầng 1: định danh, đồng thuận, vé gọi, bản ghi `/v2/data`, nhật ký chuỗi băm, Console quản trị |
| [junctura-workspace](https://github.com/vku2-open-source-2026/junctura-workspace) | Tầng 2: ứng dụng dùng chung cho các ngành, chạy theo gói ngành và không lưu dữ liệu riêng |
| junctura-health (repo này) | Gói ngành Y tế: `pack/`, `schemas/`, hợp đồng năng lực, thư viện FHIR, `@junctura/health-ui`, dữ liệu mẫu và môi trường demo |
| [junctura-clinic](https://github.com/vku2-open-source-2026/junctura-clinic) | Ứng dụng Tầng 3 (trạm y tế xã): quản lý hồ sơ, hàng chờ khám, tiêm chủng và chuyển tuyến |
| [junctura-hospital](https://github.com/vku2-open-source-2026/junctura-hospital) | Ứng dụng Tầng 3 (Bệnh viện A): tiếp nhận chuyển tuyến, chuyển viện, kê đơn |
| [junctura-hospital-b](https://github.com/vku2-open-source-2026/junctura-hospital-b) | Ứng dụng Tầng 3 (Bệnh viện B): tiếp nhận trực tiếp từ trạm hoặc chuyển viện hai chiều với A |
| [junctura-myhealth](https://github.com/vku2-open-source-2026/junctura-myhealth) | Ứng dụng Tầng 3 (sổ sức khỏe): cấp và thu hồi đồng thuận, xem ai đã truy cập |
| [junctura-pharmacy](https://github.com/vku2-open-source-2026/junctura-pharmacy) | Ứng dụng Tầng 3 (nhà thuốc): xác minh đơn thuốc trước khi phát |
| [junctura-insurance](https://github.com/vku2-open-source-2026/junctura-insurance) | Ứng dụng Tầng 3 (bảo hiểm): xác minh chi phí, chỉ nhận câu trả lời có hoặc không |

## Hợp đồng năng lực

Mỗi hợp đồng chỉ có một định nghĩa trong [`contracts/`](contracts/README.md). Cài bằng `npm install @junctura/health-contracts`.

| Năng lực | Bên cung cấp | Bên gọi | Mục đích | Cấp cứu | FHIR |
| --- | --- | --- | --- | --- | --- |
| `referral-summary` | Clinic | Bệnh viện A và B | Tiếp nhận chuyển tuyến | Không | Có |
| `allergy-list` | Clinic | Bệnh viện A, B và Pharmacy | Điều trị hoặc phát thuốc | Có | Có |
| `transfer-summary` | Bệnh viện chuyển đi | Bệnh viện còn lại | Tiếp nhận chuyển viện | Không | Có |
| `prescription-verify` | Bệnh viện kê đơn | Pharmacy | Xác minh trước khi phát | Không | Có |
| `prescription-dispensed` | Bệnh viện kê đơn | Pharmacy | Báo đã phát thuốc | Không | Có |
| `pre-visit-summary` | Clinic | Bệnh viện A | Điều trị | Có | Không |
| `vaccination-history` | Clinic | Bệnh viện A | Điều trị | Không | Không |
| `claim-verify` | Bệnh viện A | Insurance | Giám định chi phí | Không | Không |

Năm năng lực đầu dùng FHIR R4, xem [Chuẩn FHIR](#chuẩn-fhir).

## Bắt đầu nhanh

Bạn cần Git và Node.js 24 (xem `.node-version`). Để dựng demo, bạn cần thêm Docker và đặt [junctura-dxos](https://github.com/vku2-open-source-2026/junctura-dxos) cạnh repo này.

### Build từ mã nguồn và kiểm thử

```sh
git clone https://github.com/vku2-open-source-2026/junctura-health.git
cd junctura-health
npm run check
npm test
npm run ui:install
npm run ui:build
```

Chạy `npm run check` và `npm test` ngay ở thư mục gốc của repo, không cần cài phụ thuộc. Hai lệnh `ui:*` lần lượt cài phụ thuộc theo lockfile trong `ui/` và build thư viện giao diện tại đó.

Để kiểm tra archive mã nguồn, tải `junctura-health-0.6.0.tar.gz` và `junctura-health-0.6.0.tar.gz.sha256` từ [Releases](https://github.com/vku2-open-source-2026/junctura-health/releases). Chạy các lệnh sau trong thư mục tải về.

```sh
sha256sum -c junctura-health-0.6.0.tar.gz.sha256
tar -xzf junctura-health-0.6.0.tar.gz
cd junctura-health-0.6.0
npm test
npm run seed:check
```

`npm run check` chạy trong checkout Git để kiểm tra các tệp Git quản lý. Với mã nguồn giải nén từ archive, bạn vẫn chạy được `npm test`. Để chạy thêm kiểm tra chéo, đặt `JUNCTURA_DXOS_DIR` và `JUNCTURA_WORKSPACE_DIR` trỏ đến các thư mục có phiên bản tương ứng trong [`suite.json`](suite.json). Sau đó cài phụ thuộc cho backend Workspace bằng `npm --prefix "$JUNCTURA_WORKSPACE_DIR/server" ci`.

Nếu có sẵn `../junctura-dxos` hoặc bạn đã đặt `JUNCTURA_DXOS_DIR`, lệnh `npm test` còn đối chiếu hợp đồng với bộ kiểm tra của Junctura.

### Dựng môi trường demo

```sh
# 1. Trong thư mục junctura-dxos
npm run setup
npm run local:up
npm run directory:provision

# 2. Trong repo này
npm run demo:setup
```

`demo:setup` liên kết tài khoản người bệnh với định danh đã xác minh bằng thuộc tính `subject_id`. Lệnh `directory:provision` chuẩn bị thuộc tính này trong Directory. Chỉ quản trị viên được xem và sửa thuộc tính đó.

Lệnh `demo:setup` tạo tài khoản, đăng ký ứng dụng, công bố năng lực và cấp quyền gọi. Cài pack Y tế với hai đơn vị bệnh viện trong Workspace. Sau khi chạy MyHealth, chạy `npm run demo:setup -- --consents` để cấp đồng thuận theo từng cơ sở cho An và Bình.

1. Kịch bản A. Y sĩ chuyển An từ Clinic đến Bệnh viện A. Bác sĩ A xin hồ sơ và dị ứng qua năng lực, tiếp nhận rồi kê đơn. Pharmacy xác minh với A và kiểm dị ứng trước khi phát.
2. Kịch bản A'. Y sĩ chuyển thẳng từ Clinic đến Bệnh viện B. Bác sĩ B đọc dữ liệu bằng đồng thuận của B rồi tiếp nhận.
3. Kịch bản B. Y sĩ chuyển Bình đến A. A chuyển viện cho B, nêu lý do và cập nhật cùng ca. B xin hồ sơ chuyển viện từ A và dị ứng từ Clinic, kê đơn rồi nhận thông báo phát thuốc từ Pharmacy. Quy trình hỗ trợ cả B → A.

Sở Y tế xem thời gian và nhật ký của cả chuỗi trong Workspace. Xem [kịch bản từng bước và các cổng](demo/README.md), [cách dựng bộ ứng dụng](docs/SUITE.md) và [nguồn và giấy phép dữ liệu](docs/NGUON-VA-GIAY-PHEP.md).

### Lệnh thường dùng

| Lệnh | Tác dụng |
| --- | --- |
| `npm run check` | Kiểm tra cú pháp mã nguồn và tính hợp lệ của hợp đồng |
| `npm run check:fhir` | Kiểm ví dụ, resource mẫu và hệ mã FHIR (đặt `FHIR_R4_SCHEMA` để đối chiếu lược đồ chính thức) |
| `npm run seed:generate` · `seed:check` | Sinh và kiểm dữ liệu mẫu, gồm bản FHIR |
| `npm run check:reuse` | Kiểm tra tuân thủ REUSE 3.3 (cần `pip install -r requirements-reuse.txt`) |
| `npm test` | Kiểm thử hợp đồng, dữ liệu mẫu và logic dựng demo |
| `npm run demo:setup` | Dựng môi trường demo trên Junctura DX-OS |
| `npm run ui:install` · `ui:test` · `ui:build` | Cài, kiểm thử, build thư viện giao diện |
| `npm run ui:preview` | Mở trang xem thử mọi thành phần giao diện |

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Hợp đồng, thư viện FHIR, công cụ demo, dữ liệu mẫu | Node.js 24 (JavaScript ESM) |
| Thư viện giao diện | React 19, Vite, TypeScript, Tailwind |
| SDK Tầng 1 | [`@junctura/server-client`](https://www.npmjs.com/package/@junctura/server-client) |
| Đóng gói, CI | npm, GitHub Actions |

Repo khai báo thư viện bên thứ ba trong `package.json` và `package-lock.json`. Khi cài, npm tải thư viện từ registry. Repo không chứa bản sao mã nguồn của các thư viện này. Xem phiên bản và giấy phép trong [THIRD-PARTY.md](THIRD-PARTY.md).

## Tài liệu

Tra cứu theo chủ đề trong [API](docs/API.md), [Cấu hình](docs/CONFIGURATION.md) và [Kiểm thử](docs/TESTING.md).

| | |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Vị trí của gói ngành, thành phần, luồng chia sẻ, pack cho Workspace, hạn chế |
| [docs/FHIR.md](docs/FHIR.md) | Resource, trường chọn lọc, bộ sinh lược đồ và các lớp kiểm tra |
| [docs/DATA.md](docs/DATA.md) | Collection, resource và hai người bệnh giả lập An và Bình |
| [docs/SUITE.md](docs/SUITE.md) | Bảng phiên bản Junctura Suite, cách dựng cả bộ, luồng chuyển tuyến và nghiệm thu mức 3 |
| [docs/new-app.md](docs/new-app.md) | Các bước dựng ứng dụng Tầng 3 mới |
| [docs/APPS.md](docs/APPS.md) | Tính năng, dữ liệu của từng ứng dụng và phạm vi dùng AI |
| [docs/DESIGN.md](docs/DESIGN.md) | Nguyên tắc thiết kế, quy tắc an toàn hiển thị |
| [docs/UX.md](docs/UX.md) | Người dùng, luồng công việc và bố cục |
| [contracts/README.md](contracts/README.md) | Quy tắc hợp đồng và cách đổi hợp đồng |
| [seed/README.md](seed/README.md) | Bộ sinh dữ liệu mẫu giả lập |
| [demo/README.md](demo/README.md) | Môi trường demo, các cổng và tệp sinh ra |
| [CHANGELOG.md](CHANGELOG.md) | Lịch sử thay đổi |
| [SECURITY.md](SECURITY.md) | Cách báo lỗ hổng bảo mật |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Quy tắc ứng xử |
| [THIRD-PARTY.md](THIRD-PARTY.md) | Thư viện bên thứ ba và giấy phép |

## Cấu trúc thư mục

```text
contracts/   hợp đồng năng lực (npm: @junctura/health-contracts), contracts/fhir/ (@junctura/health-fhir)
pack/        pack Y tế cho Junctura Workspace (manifest, đơn vị mẫu, BPMN)
schemas/     27 lược đồ collection cho bản ghi ở Tầng 1 (/v2/data), schemas/fhir/
workflows/   quy trình y tế BPMN dùng chung (bản đóng gói trong pack/workflows/)
ui/          thư viện giao diện (npm: @junctura/health-ui)
site/        Trang giới thiệu tĩnh tại health.junctura.studio
seed/        bộ sinh dữ liệu mẫu giả lập, xác định theo seed
demo/        dựng môi trường demo trên Junctura DX-OS
docs/        kiến trúc, thiết kế, UX, tính năng từng ứng dụng, hướng dẫn dựng app mới
tests/       kiểm thử hợp đồng, dữ liệu mẫu, demo
scripts/     kiểm tra cú pháp và tuân thủ REUSE
```

[`seed/`](seed/README.md) tạo dữ liệu cho 50 người bệnh giả lập ở Đà Nẵng. Bộ dữ liệu không chứa thông tin người thật.

## Kiểm thử

```sh
npm run check         # cú pháp và hợp đồng
npm run check:reuse   # REUSE 3.3
npm test              # hợp đồng, dữ liệu mẫu, demo
npm run ui:test       # thư viện giao diện
```

GitHub Actions chạy cả bốn lệnh ở mỗi Pull Request.

## Đóng góp

Bạn có thể báo lỗi hoặc gửi đề xuất tại [Issues](https://github.com/vku2-open-source-2026/junctura-health/issues). Nếu phát hiện lỗ hổng bảo mật, hãy báo theo hướng dẫn trong [SECURITY.md](SECURITY.md).

Trước khi gửi Pull Request, đọc [CONTRIBUTING.md](CONTRIBUTING.md) và [Quy tắc ứng xử](CODE_OF_CONDUCT.md). Dùng chuẩn Conventional Commits và tuyệt đối không commit tệp `.env` hay khóa bí mật. Xem lịch sử thay đổi trong [CHANGELOG.md](CHANGELOG.md).

## Giấy phép

Junctura Health phát hành theo [Apache License 2.0](LICENSE), giấy phép nguồn mở được OSI phê chuẩn (Copyright 2026 Junctura Contributors). Bạn có thể dùng, sửa và phân phối lại phần mềm, kể cả cho mục đích thương mại, miễn là giữ thông báo bản quyền và giấy phép, đồng thời ghi rõ các thay đổi. Giấy phép cũng cấp quyền sử dụng bằng sáng chế liên quan. Phần mềm không kèm bảo hành.

<!-- REUSE-IgnoreStart -->
- Mỗi tệp mã nguồn ghi giấy phép bằng dòng [SPDX](https://spdx.dev/) (`SPDX-License-Identifier: Apache-2.0`). Với các tệp không hỗ trợ chú thích (JSON, dữ liệu), repo khai báo giấy phép trong [REUSE.toml](REUSE.toml). Dự án tuân thủ chuẩn [REUSE 3.3](https://reuse.software/). Dùng `reuse lint` để kiểm tra.
<!-- REUSE-IgnoreEnd -->
- Xem toàn văn giấy phép trong [LICENSE](LICENSE) và thông báo bản quyền trong [NOTICE](NOTICE).
- Mỗi thành phần bên thứ ba giữ giấy phép nguồn mở riêng. Repo khai báo các thành phần này trong `package.json` và cài từ registry, không chép hoặc sửa mã nguồn. Xem danh sách, phiên bản và giấy phép trong [THIRD-PARTY.md](THIRD-PARTY.md).
