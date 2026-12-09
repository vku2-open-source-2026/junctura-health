<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<div align="center">

<img src="docs/assets/logo.svg" alt="Junctura" width="88" height="88">

# Junctura Health

**Junctura Health đặt ra quy tắc chung để trạm y tế, bệnh viện, nhà thuốc và bảo hiểm trao đổi dữ liệu. Các bên chỉ chia sẻ phần cần thiết khi người bệnh đồng ý. Hệ thống ghi lại mọi lần truy cập. Các cơ sở cùng xử lý hồ sơ trên Junctura Workspace với gói Y tế, còn Sở Y tế điều phối công việc.**

[![Checks](https://github.com/vku2-open-source-2026/junctura-health/actions/workflows/ci.yml/badge.svg)](https://github.com/vku2-open-source-2026/junctura-health/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@junctura/health-contracts?label=health-contracts&color=176B80)](https://www.npmjs.com/package/@junctura/health-contracts)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![REUSE compliant](https://img.shields.io/badge/REUSE-compliant-18877A.svg)](REUSE.toml)

[Giới thiệu](#giới-thiệu) · [Giao diện](#giao-diện) · [Kiến trúc](#kiến-trúc) · [Hợp đồng năng lực](#hợp-đồng-năng-lực) · [Bắt đầu nhanh](#bắt-đầu-nhanh) · [Tài liệu](#tài-liệu)

</div>

---

## Giới thiệu

Một người bệnh khám ở trạm y tế xã rồi được chuyển lên bệnh viện. Giấy chuyển tuyến được chuyển tay. Bệnh viện hỏi lại người bệnh về tiền sử, dị ứng và tiêm chủng. Nhà thuốc không biết người bệnh có dị ứng với thuốc nào trong đơn hay không. Bảo hiểm phải xin cả hồ sơ để kiểm tra một khoản chi. Dữ liệu có thể nằm rải rác hoặc bị chia sẻ nhiều hơn mức cần thiết.

Junctura Health là gói ngành Y tế ở Tầng 3 trong mô hình ba tầng của Junctura.

- **Tầng 1** là [Junctura DX-OS](https://github.com/vku2-open-source-2026/junctura-dxos), phần lõi dùng chung cho các ngành. DX-OS quản lý định danh, đồng thuận, vé gọi, bản ghi, lưu trữ, workflow và nhật ký, đồng thời cung cấp Console quản trị.
- **Tầng 2** là [Junctura Workspace](https://github.com/vku2-open-source-2026/junctura-workspace), ứng dụng dùng chung cho các ngành. Workspace đọc loại hồ sơ, biểu mẫu và quy trình từ gói ngành đã cài. Nhân viên các cơ sở dùng Workspace để xử lý chuyển tuyến, xác minh đơn thuốc và xác minh chi phí. Sở Y tế theo dõi hồ sơ đang chờ ở đâu.
- **Tầng 3** gồm gói Y tế (hợp đồng năng lực, pack, schemas, thư viện `@junctura/health-ui`, dữ liệu mẫu, môi trường demo) và năm ứng dụng Clinic, Hospital, Pharmacy, Insurance, MyHealth.

Mỗi ứng dụng dùng `/v2/data` của Tầng 1 qua `@junctura/server-client` để lưu bản ghi nghiệp vụ. Ứng dụng không dùng SQLite, không ghi tệp dữ liệu và không dùng volume dữ liệu. Khi nhận yêu cầu, ứng dụng trả lời theo hợp đồng năng lực. Hợp đồng quy định trước dữ liệu đầu vào, dữ liệu đầu ra, bên được gọi và mục đích được phép.

Mỗi ứng dụng dùng định danh riêng để gọi thẳng Tầng 1, không qua trạm trung gian chung. Với mỗi lần gọi, Tầng 1 kiểm tra đồng thuận, cấp vé dùng một lần và ghi audit.

### Ai làm gì trong luồng này

| Bối cảnh | Ứng dụng | Thành phần Junctura giúp gì |
| --- | --- | --- |
| **Sở Y tế** | Junctura Workspace (Tầng 2) với gói Y tế | Điều phối hồ sơ liên thông giữa các cơ sở và duyệt quyền dùng hợp đồng trong Console |
| **Trạm y tế xã** | Clinic (Tầng 3) | Lưu hồ sơ ban đầu, quản lý tiêm chủng và lập phiếu chuyển tuyến. Chỉ trả lời khi người bệnh đồng ý |
| **Bệnh viện** | Hospital (Tầng 3) | Tiếp nhận chuyển tuyến kèm hồ sơ tóm tắt và cảnh báo dị ứng. Khi truy cập cấp cứu, bệnh viện ghi lý do để rà soát sau |
| **Người bệnh** | MyHealth (Tầng 3) | Cấp và thu hồi đồng thuận, xem ai đã truy cập dữ liệu của mình |
| **Nhà thuốc** | Pharmacy (Tầng 3) | Xác minh đơn thuốc và dị ứng trước khi phát |
| **Bảo hiểm** | Insurance (Tầng 3) | Xác minh chi phí chỉ bằng câu trả lời có/không, không nhận hồ sơ |

`site/` là trang giới thiệu tĩnh tại `health.junctura.studio` và có liên kết đến năm ứng dụng Tầng 3 (xem [site/README.md](site/README.md)).

## Tính năng nổi bật

**Nguyên tắc cốt lõi**

- Mỗi lần truy cập cần có đồng thuận của người bệnh và phải đúng mục đích đã được cho phép. Người bệnh có thể thu hồi đồng thuận bất cứ lúc nào.
- Bên cung cấp chỉ trả phần dữ liệu tối thiểu theo hợp đồng. Bảo hiểm chỉ nhận câu trả lời có/không, không nhận hồ sơ.
- Người dùng phải ghi lý do khi truy cập cấp cứu. Mỗi lần truy cập như vậy đều được rà soát sau.
- Hệ thống ghi nhật ký theo chuỗi băm để không thể sửa lại. Người bệnh có thể xem ai đã truy cập dữ liệu của mình.
- Khi danh sách dị ứng trống (trường `allergyState`), giao diện luôn hiện "chưa ghi nhận" và không bao giờ hiện "không dị ứng".

**Trong repo này**

- Gói ngành Y tế ở [`pack/`](pack/README.md) gồm manifest, đơn vị mẫu và BPMN. Bạn có thể cài gói vào Junctura Workspace. Thư mục [`schemas/`](schemas/README.md) khai báo lược đồ bản ghi cho `/v2/data` của Tầng 1.
- Repo phát hành sáu hợp đồng năng lực trên npm qua gói [`@junctura/health-contracts`](https://www.npmjs.com/package/@junctura/health-contracts).
- Cả năm ứng dụng dùng chung thư viện giao diện React [`@junctura/health-ui`](https://www.npmjs.com/package/@junctura/health-ui), cũng phát hành trên npm.
- Các quy trình BPMN dùng chung cho chuyển tuyến, xác minh đơn thuốc và xác minh chi phí nằm trong [`workflows/`](workflows/README.md). Bản đóng gói nằm trong `pack/workflows/`. Workspace cài gói, còn Tầng 1 chạy quy trình theo các chính sách bắt buộc của mình.
- Bộ sinh dữ liệu mẫu tạo 50 người bệnh giả lập ở Đà Nẵng. Dùng cùng seed sẽ luôn cho cùng kết quả.
- Công cụ dựng demo dùng một lệnh để tạo 55 tài khoản, đăng ký 5 ứng dụng, công bố 6 năng lực và cấp quyền.

## Giao diện

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/preview-1.png" alt="Năm ứng dụng trên một nền tảng"><br><sub><b>Năm ứng dụng trên một nền tảng</b></sub></td>
  </tr>
</table>

## Kiến trúc

<p align="center">
  <a href="docs/images/architecture.svg"><img src="docs/images/architecture.svg" alt="Kiến trúc Tầng 3 Junctura Health: người bệnh và nhân viên cơ sở dùng năm ứng dụng gọi thẳng Tầng 1; gói ngành Y tế gồm hợp đồng, pack, lược đồ và thư viện giao diện; pack được cài vào Workspace Tầng 2" width="100%"></a>
</p>

- **Tầng 1 · Junctura DX-OS.** [junctura-dxos](https://github.com/vku2-open-source-2026/junctura-dxos) lưu dữ liệu, kiểm tra đồng thuận, cấp vé dùng một lần và ghi audit. Tầng này không có từ vựng y tế.
- **Tầng 2 · Junctura Workspace.** [junctura-workspace](https://github.com/vku2-open-source-2026/junctura-workspace) đọc gói Y tế đã cài để hiển thị hồ sơ liên thông. Workspace không lưu dữ liệu riêng.
- **Tầng 3 · Junctura Health (repo này).** Repo chứa gói ngành (hợp đồng, pack, lược đồ, thư viện giao diện, dữ liệu mẫu, công cụ demo). Năm ứng dụng Clinic, Hospital, MyHealth, Pharmacy, Insurance nằm ở repo riêng.

Ứng dụng Tầng 3 lưu bản ghi nghiệp vụ ở Tầng 1 qua `/v2/data` bằng `@junctura/server-client`. Các ứng dụng không lưu bản ghi cục bộ, không gọi trực tiếp nhau và không đọc cơ sở dữ liệu của nhau. Mỗi ứng dụng dùng định danh riêng để gọi thẳng Tầng 1. Tầng 1 kiểm tra đồng thuận, cấp vé dùng một lần và ghi audit. Bên cung cấp đổi vé, kiểm tra mục đích và người bệnh rồi mới trả dữ liệu.

Chi tiết: [Kiến trúc](docs/ARCHITECTURE.md) · [Thiết kế và an toàn hiển thị](docs/DESIGN.md) · [Mô hình ba tầng](https://github.com/vku2-open-source-2026/junctura-dxos/blob/main/docs/TIER_MODEL.md).

### Bên trong gói Y tế

| Thư mục | Nội dung |
| --- | --- |
| `contracts/` | Sáu hợp đồng năng lực, phát hành trên npm (`@junctura/health-contracts`) |
| `pack/` | Gói `health` cho Workspace: nhóm, loại đơn vị, loại hồ sơ, biểu mẫu, BPMN |
| `schemas/` | Lược đồ collection cho bản ghi ở Tầng 1 (`/v2/data`) |
| `ui/` | Thư viện giao diện React `@junctura/health-ui` |
| `seed/`, `demo/` | Dữ liệu mẫu giả lập và công cụ dựng demo trên Tầng 1 |

### Một lần chia sẻ dữ liệu diễn ra thế nào

```mermaid
sequenceDiagram
  participant MH as MyHealth (người bệnh)
  participant H as Hospital (bên gọi)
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

### Các ứng dụng

| Repo | Vai trò |
| --- | --- |
| [junctura-dxos](https://github.com/vku2-open-source-2026/junctura-dxos) | Tầng 1: định danh, đồng thuận, vé gọi, bản ghi `/v2/data`, nhật ký chuỗi băm, Console quản trị |
| [junctura-workspace](https://github.com/vku2-open-source-2026/junctura-workspace) | Tầng 2: ứng dụng dùng chung cho các ngành, chạy theo gói ngành và không lưu dữ liệu riêng |
| **junctura-health** (repo này) | Tầng 3: gói ngành Y tế gồm `pack/`, `schemas/`, hợp đồng năng lực, `@junctura/health-ui`, dữ liệu mẫu và môi trường demo |
| [junctura-clinic](https://github.com/vku2-open-source-2026/junctura-clinic) | Tầng 3 (trạm y tế xã): quản lý hồ sơ, hàng chờ khám, tiêm chủng và chuyển tuyến |
| [junctura-hospital](https://github.com/vku2-open-source-2026/junctura-hospital) | Tầng 3 (bệnh viện): tiếp nhận chuyển tuyến, cảnh báo dị ứng và truy cập cấp cứu |
| [junctura-myhealth](https://github.com/vku2-open-source-2026/junctura-myhealth) | Tầng 3 (sổ sức khỏe): cấp và thu hồi đồng thuận, xem ai đã truy cập |
| [junctura-pharmacy](https://github.com/vku2-open-source-2026/junctura-pharmacy) | Tầng 3 (nhà thuốc): xác minh đơn thuốc trước khi phát |
| [junctura-insurance](https://github.com/vku2-open-source-2026/junctura-insurance) | Tầng 3 (bảo hiểm): xác minh chi phí, chỉ nhận câu trả lời có/không |

## Hợp đồng năng lực

Mỗi hợp đồng chỉ có một định nghĩa trong [`contracts/`](contracts/README.md). Cài gói bằng `npm install @junctura/health-contracts`.

| Năng lực | Bên cung cấp | Bên gọi | Mục đích | Cấp cứu |
| --- | --- | --- | --- | --- |
| `pre-visit-summary` | Clinic | Hospital | `treatment` | Có |
| `allergy-list` | Clinic | Hospital, Pharmacy | `treatment`, `dispensing` | Có |
| `vaccination-history` | Clinic | Hospital | `treatment` | Không |
| `referral-summary` | Clinic | Hospital | `referral_intake` | Không |
| `prescription-verify` | Hospital | Pharmacy | `dispensing` | Không |
| `claim-verify` | Hospital | Insurance | `claim_review` | Không |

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

Lệnh `demo:setup` tạo 55 tài khoản demo, đăng ký 5 ứng dụng, công bố 6 năng lực và cấp quyền gọi theo bảng hợp đồng năng lực. Chạy lại lệnh nhiều lần vẫn an toàn. Xem hướng dẫn, các cổng và tệp sinh ra trong [`demo/README.md`](demo/README.md). Sau đó chạy từng ứng dụng theo README của ứng dụng đó, chẳng hạn [junctura-clinic](https://github.com/vku2-open-source-2026/junctura-clinic#readme).

> Bạn có thể dùng một lệnh `docker compose` để chạy cả bộ (Workspace với gói Y tế và năm ứng dụng).
> Xem [docs/SUITE.md](docs/SUITE.md) và [`suite.json`](suite.json).

Archive Health `0.6.0` chứa pack `health@0.3.0` cho Workspace. Gói này định nghĩa biểu mẫu, vai trò, đơn vị và BPMN. Trong luồng bốn vai trò, người dùng mở hồ sơ trong Workspace. Luồng Clinic → Hospital dùng phiếu chuyển tuyến và kiểm tra quyền qua Core.

### Lệnh thường dùng

| Lệnh | Tác dụng |
| --- | --- |
| `npm run check` | Kiểm tra cú pháp mã nguồn và tính hợp lệ của hợp đồng |
| `npm run check:reuse` | Kiểm tra tuân thủ REUSE 3.3 (cần `pip install -r requirements-reuse.txt`) |
| `npm test` | Kiểm thử hợp đồng, dữ liệu mẫu và logic dựng demo |
| `npm run demo:setup` | Dựng môi trường demo trên Junctura DX-OS |
| `npm run ui:install` · `ui:test` · `ui:build` | Cài, kiểm thử, build thư viện giao diện |
| `npm run ui:preview` | Mở trang xem thử mọi thành phần giao diện |

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Hợp đồng, công cụ demo, dữ liệu mẫu | Node.js 24 (JavaScript ESM) |
| Thư viện giao diện | React 19, Vite, TypeScript, Tailwind |
| SDK Tầng 1 | [`@junctura/server-client`](https://www.npmjs.com/package/@junctura/server-client) |
| Đóng gói, CI | npm, GitHub Actions |

Repo khai báo thư viện bên thứ ba trong `package.json` và `package-lock.json`. Khi cài, npm tải thư viện từ registry. Repo không chứa bản sao mã nguồn của các thư viện này. Xem phiên bản và giấy phép trong [THIRD-PARTY.md](THIRD-PARTY.md).

## Tài liệu

Tra cứu theo chủ đề trong [API](docs/API.md), [Cấu hình](docs/CONFIGURATION.md) và [Kiểm thử](docs/TESTING.md).

| | |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Vị trí Tầng 3, thành phần của gói, luồng chia sẻ, gói cho Workspace, hạn chế |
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
contracts/   hợp đồng năng lực (npm: @junctura/health-contracts)
pack/        gói ngành Y tế cho Junctura Workspace (manifest, đơn vị mẫu, BPMN)
schemas/     lược đồ collection cho bản ghi ở Tầng 1 (/v2/data)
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

Dự án hoan nghênh mọi đóng góp. Bạn có thể báo lỗi hoặc gửi đề xuất tại [Issues](https://github.com/vku2-open-source-2026/junctura-health/issues). Nếu phát hiện lỗ hổng bảo mật, hãy báo theo hướng dẫn trong [SECURITY.md](SECURITY.md).

Trước khi gửi Pull Request, đọc [CONTRIBUTING.md](CONTRIBUTING.md) và [Quy tắc ứng xử](CODE_OF_CONDUCT.md). Dùng chuẩn Conventional Commits và tuyệt đối không commit tệp `.env` hay khóa bí mật. Xem lịch sử thay đổi trong [CHANGELOG.md](CHANGELOG.md).

## Giấy phép

Junctura Health là phần mềm tự do, phát hành theo [Apache License 2.0](LICENSE), giấy phép nguồn mở được OSI phê chuẩn (Copyright 2026 Junctura Contributors). Bạn có thể dùng, sửa và phân phối lại phần mềm, kể cả cho mục đích thương mại, miễn là giữ thông báo bản quyền và giấy phép, đồng thời ghi rõ các thay đổi. Giấy phép cũng cấp quyền sử dụng bằng sáng chế liên quan. Phần mềm không kèm bảo hành.

<!-- REUSE-IgnoreStart -->
- Mỗi tệp mã nguồn ghi giấy phép bằng dòng [SPDX](https://spdx.dev/) (`SPDX-License-Identifier: Apache-2.0`). Với các tệp không hỗ trợ chú thích (JSON, dữ liệu), repo khai báo giấy phép trong [REUSE.toml](REUSE.toml). Dự án tuân thủ chuẩn [REUSE 3.3](https://reuse.software/). Dùng `reuse lint` để kiểm tra.
<!-- REUSE-IgnoreEnd -->
- Xem toàn văn giấy phép trong [LICENSE](LICENSE) và thông báo bản quyền trong [NOTICE](NOTICE).
- Mỗi thành phần bên thứ ba giữ giấy phép nguồn mở riêng. Repo khai báo các thành phần này trong `package.json` và cài từ registry, không chép hoặc sửa mã nguồn. Xem danh sách, phiên bản và giấy phép trong [THIRD-PARTY.md](THIRD-PARTY.md).
