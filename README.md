<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<div align="center">

<img src="docs/assets/logo.svg" alt="Junctura" width="88" height="88">

# Junctura Health

**Không gian y tế liên thông: luật chơi chung để trạm y tế, bệnh viện, nhà thuốc và bảo hiểm trao đổi dữ liệu (chỉ khi người bệnh đồng ý, chỉ phần cần thiết, mọi lần truy cập đều để lại dấu vết), và Junctura Workspace chạy gói Y tế, nơi các cơ sở cùng làm việc và Sở Y tế điều hành.**

[![Checks](https://github.com/vku2-open-source-2026/junctura-health/actions/workflows/ci.yml/badge.svg)](https://github.com/vku2-open-source-2026/junctura-health/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@junctura/health-contracts?label=health-contracts&color=176B80)](https://www.npmjs.com/package/@junctura/health-contracts)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![REUSE compliant](https://img.shields.io/badge/REUSE-compliant-18877A.svg)](REUSE.toml)

[Giới thiệu](#giới-thiệu) · [Giao diện](#giao-diện) · [Kiến trúc](#kiến-trúc) · [Hợp đồng năng lực](#hợp-đồng-năng-lực) · [Bắt đầu nhanh](#bắt-đầu-nhanh) · [Tài liệu](#tài-liệu)

</div>

---

## Giới thiệu

Một người bệnh khám ở trạm y tế xã rồi được chuyển lên bệnh viện. Bệnh viện hỏi lại tiền sử, dị ứng, tiêm chủng; giấy chuyển tuyến đi bằng tay; nhà thuốc không biết đơn có xung đột dị ứng hay không; bảo hiểm phải xin cả hồ sơ để kiểm tra một khoản chi. Dữ liệu nằm rải rác, hoặc bị chia sẻ nhiều hơn mức cần thiết.

**Junctura Health** là **gói ngành Y tế ở Tầng 3** trong mô hình ba tầng của Junctura. **Tầng 1** là [Junctura DX-OS](https://github.com/vku2-open-source-2026/junctura-dxos), lõi trung lập giữ định danh, đồng thuận, vé gọi, bản ghi, lưu trữ, workflow, nhật ký và Console quản trị. **Tầng 2** là [Junctura Workspace](https://github.com/vku2-open-source-2026/junctura-workspace), ứng dụng dùng chung trung lập ngành: nó đọc gói ngành đã cài để có loại hồ sơ, biểu mẫu và quy trình, rồi cho nhân viên các cơ sở xử lý hồ sơ liên thông như chuyển tuyến, xác minh đơn thuốc, xác minh chi phí, còn Sở Y tế theo dõi hồ sơ đang chờ ở đâu. **Tầng 3** là gói Y tế này (hợp đồng năng lực, pack, schemas, thư viện `@junctura/health-ui`, dữ liệu mẫu, môi trường demo) cùng năm ứng dụng Clinic, Hospital, Pharmacy, Insurance, MyHealth. Mỗi ứng dụng lưu bản ghi nghiệp vụ của mình ở Tầng 1 qua `/v2/data` bằng `@junctura/server-client` — không SQLite, không ghi tệp dữ liệu, không volume dữ liệu — và chỉ trả lời khi được hỏi, theo một **hợp đồng năng lực** định nghĩa trước dữ liệu vào, dữ liệu ra, bên được gọi và mục đích được phép. Các ứng dụng không gọi nhau qua một trạm trung gian: mỗi app gọi thẳng Tầng 1 bằng định danh riêng của mình; Tầng 1 kiểm tra đồng thuận, cấp vé dùng một lần và ghi audit cho mỗi lần gọi.

### Ai làm gì trong luồng này

| Bối cảnh | Ứng dụng | Thành phần Junctura giúp gì |
| --- | --- | --- |
| **Sở Y tế** | Junctura Workspace (Tầng 2) với gói Y tế | Điều phối hồ sơ liên thông giữa các cơ sở, duyệt quyền dùng hợp đồng trong Console |
| **Trạm y tế xã** | Clinic (Tầng 3) | Giữ hồ sơ ban đầu, tiêm chủng, lập phiếu chuyển tuyến; chỉ trả lời khi người bệnh đồng ý |
| **Bệnh viện** | Hospital (Tầng 3) | Tiếp nhận chuyển tuyến với hồ sơ tóm tắt và cảnh báo dị ứng; truy cập cấp cứu có ghi lý do và hậu kiểm |
| **Người bệnh** | MyHealth (Tầng 3) | Cấp và thu hồi đồng thuận, xem ai đã truy cập dữ liệu của mình |
| **Nhà thuốc** | Pharmacy (Tầng 3) | Xác minh đơn thuốc và dị ứng trước khi phát |
| **Bảo hiểm** | Insurance (Tầng 3) | Xác minh chi phí chỉ bằng câu trả lời có/không, không nhận hồ sơ |

`site/` là trang giới thiệu tĩnh tại `health.junctura.studio`, dẫn tới năm ứng dụng Tầng 3 (xem [site/README.md](site/README.md)).

`portal/` trong repo là **Cổng Junctura Health cũ**, đã ngừng: vai trò Tầng 2 và chức năng điều phối đã chuyển sang **Junctura Workspace**. Mã còn lại chỉ để tham chiếu lịch sử, không phải ứng dụng đang chạy.

## Tính năng nổi bật

**Nguyên tắc cốt lõi**
- **Người bệnh quyết định:** mỗi truy cập cần đồng thuận, đúng mục đích; thu hồi được bất cứ lúc nào.
- **Chỉ chia sẻ phần cần thiết:** dữ liệu trả về nhỏ nhất theo hợp đồng. Bảo hiểm chỉ nhận có/không, không nhận hồ sơ.
- **Cấp cứu có kiểm soát:** truy cập khẩn cấp phải ghi lý do và được rà soát sau.
- **Có thể kiểm chứng:** nhật ký chuỗi băm không sửa được; người bệnh xem lại ai đã truy cập dữ liệu của mình.
- **An toàn khi hiển thị:** danh sách dị ứng rỗng luôn hiện là "chưa ghi nhận", không bao giờ là "không dị ứng" (trường `allergyState`).

**Trong repo này**
- Gói ngành Y tế cài được vào Junctura Workspace tại [`pack/`](pack/README.md) (manifest, đơn vị mẫu, BPMN); [`schemas/`](schemas/README.md) khai báo lược đồ bản ghi cho `/v2/data` của Tầng 1.
- Sáu hợp đồng năng lực, phát hành trên npm thành [`@junctura/health-contracts`](https://www.npmjs.com/package/@junctura/health-contracts).
- Thư viện giao diện React dùng chung cho cả năm ứng dụng, phát hành thành [`@junctura/health-ui`](https://www.npmjs.com/package/@junctura/health-ui).
- Quy trình y tế BPMN dùng chung trong [`workflows/`](workflows/README.md) và bản đóng gói trong `pack/workflows/`: chuyển tuyến, xác minh đơn thuốc, xác minh chi phí — Workspace cài gói và Tầng 1 thực thi qua chính sách nghiêm của nó.
- Bộ sinh dữ liệu mẫu: 50 người bệnh giả lập ở Đà Nẵng, cùng seed luôn cho cùng kết quả.
- Công cụ dựng môi trường demo: một lệnh tạo 55 tài khoản, đăng ký 5 ứng dụng, công bố 6 năng lực và cấp quyền.

## Giao diện

Ảnh chụp từ bản demo, dữ liệu là dữ liệu giả lập.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/preview-1.png" alt="Năm ứng dụng trên một nền tảng"><br><sub><b>Năm ứng dụng trên một nền tảng</b></sub></td>
  </tr>
</table>

## Kiến trúc

```mermaid
flowchart TB
  subgraph T3["Tầng 3 · nghiệp vụ Y tế"]
    subgraph PACK["Gói Y tế · repo này (junctura-health)"]
      CT["contracts<br/>hợp đồng năng lực"]
      WF["pack · workflows<br/>nhãn, biểu mẫu, quy trình"]
      UI["ui<br/>thư viện giao diện"]
      SD["seed · demo<br/>dữ liệu mẫu, dựng demo"]
      SC["schemas<br/>lược đồ bản ghi Tầng 1"]
    end

    subgraph APPS["Ứng dụng ngành"]
      CL["Clinic<br/>trạm y tế"]
      HO["Hospital<br/>bệnh viện"]
      MH["MyHealth<br/>người bệnh"]
      PH["Pharmacy<br/>nhà thuốc"]
      IN["Insurance<br/>bảo hiểm"]
    end
  end

  WS["Tầng 2 · Junctura Workspace<br/>ứng dụng dùng chung, trung lập ngành<br/>chạy theo gói ngành"]
  J["Junctura DX-OS · Tầng 1<br/>định danh · đồng thuận · vé gọi dùng một lần · nhật ký chuỗi băm · kho bản ghi /v2/data"]

  CL & HO & MH & PH & IN --> J
  WS --> J
  CT -. định nghĩa .-> APPS
  WF -. cài gói .-> WS
  SC -. đăng ký .-> J
  UI -. dùng chung .-> APPS
  SD -. nạp dữ liệu .-> APPS
```

Các ứng dụng (Tầng 3) lưu bản ghi nghiệp vụ của mình ở Tầng 1 qua `/v2/data` bằng `@junctura/server-client`; chúng không lưu cục bộ, không gọi thẳng nhau và không đọc cơ sở dữ liệu của nhau. Không có một trạm trung gian chung nào đứng giữa chúng: mỗi app gọi thẳng Tầng 1 bằng định danh riêng của mình, Tầng 1 kiểm tra đồng thuận, cấp vé dùng một lần và ghi audit; bên cung cấp đổi vé, kiểm tra mục đích và người bệnh, rồi mới trả dữ liệu. Junctura Workspace (Tầng 2) không giữ dữ liệu riêng: nó đọc gói ngành đã cài, gọi Tầng 1 thay mặt người dùng và hiển thị hồ sơ liên thông.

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
| [junctura-workspace](https://github.com/vku2-open-source-2026/junctura-workspace) | Tầng 2: ứng dụng dùng chung, trung lập ngành, chạy theo gói ngành; không lưu dữ liệu riêng |
| **junctura-health** (repo này) | Tầng 3 — gói ngành Y tế: `pack/`, `schemas/`, hợp đồng năng lực, `@junctura/health-ui`, dữ liệu mẫu, môi trường demo |
| `portal/` của repo này | **Đã ngừng** — Cổng Junctura Health cũ (từng là giao diện Tầng 2), đã được thay bằng Junctura Workspace; mã còn trong repo để tham chiếu, không phải Tầng 2 hiện hành |
| [junctura-clinic](https://github.com/vku2-open-source-2026/junctura-clinic) | Tầng 3 — Trạm y tế xã: hồ sơ, hàng chờ khám, tiêm chủng, chuyển tuyến |
| [junctura-hospital](https://github.com/vku2-open-source-2026/junctura-hospital) | Tầng 3 — Bệnh viện: tiếp nhận chuyển tuyến, cảnh báo dị ứng, truy cập cấp cứu |
| [junctura-myhealth](https://github.com/vku2-open-source-2026/junctura-myhealth) | Tầng 3 — Sổ sức khỏe: cấp và thu hồi đồng thuận, xem ai đã truy cập |
| [junctura-pharmacy](https://github.com/vku2-open-source-2026/junctura-pharmacy) | Tầng 3 — Nhà thuốc: xác minh đơn thuốc trước khi phát |
| [junctura-insurance](https://github.com/vku2-open-source-2026/junctura-insurance) | Tầng 3 — Bảo hiểm: xác minh chi phí, chỉ nhận có/không |

## Hợp đồng năng lực

Định nghĩa một lần trong [`contracts/`](contracts/README.md), cài bằng `npm install @junctura/health-contracts`.

| Năng lực | Bên cung cấp | Bên gọi | Mục đích | Cấp cứu |
| --- | --- | --- | --- | --- |
| `pre-visit-summary` | Clinic | Hospital | `treatment` | Có |
| `allergy-list` | Clinic | Hospital, Pharmacy | `treatment`, `dispensing` | Có |
| `vaccination-history` | Clinic | Hospital | `treatment` | Không |
| `referral-summary` | Clinic | Hospital | `referral_intake` | Không |
| `prescription-verify` | Hospital | Pharmacy | `dispensing` | Không |
| `claim-verify` | Hospital | Insurance | `claim_review` | Không |

## Bắt đầu nhanh

**Yêu cầu:** Git, Node.js 24 (xem `.node-version`). Dựng môi trường demo cần thêm Docker và [junctura-dxos](https://github.com/vku2-open-source-2026/junctura-dxos) đặt cạnh repo này.

### Build từ mã nguồn và kiểm thử

```sh
git clone https://github.com/vku2-open-source-2026/junctura-health.git
cd junctura-health
npm run check
npm test
npm run ui:install
npm run ui:build
```

`npm run check` và `npm test` chạy trực tiếp ở gốc repo mà không cần cài phụ thuộc. Hai lệnh `ui:*` cài phụ thuộc theo lockfile trong `ui/` rồi build thư viện giao diện tại đó.

Để kiểm tra archive mã nguồn, tải `junctura-health-0.6.0.tar.gz` và `junctura-health-0.6.0.tar.gz.sha256` từ [Releases](https://github.com/vku2-open-source-2026/junctura-health/releases). Chạy các lệnh sau trong thư mục tải về.

```sh
sha256sum -c junctura-health-0.6.0.tar.gz.sha256
tar -xzf junctura-health-0.6.0.tar.gz
cd junctura-health-0.6.0
npm test
npm run seed:check
```

`npm run check` kiểm tra tệp được Git quản lý và chạy trong checkout Git. Khi kiểm từ archive, `npm test` vẫn chạy. Để chạy thêm kiểm tra chéo, đặt `JUNCTURA_DXOS_DIR` và `JUNCTURA_WORKSPACE_DIR` tới các thư mục cùng phiên bản trong [`suite.json`](suite.json), rồi cài phụ thuộc backend Workspace bằng `npm --prefix "$JUNCTURA_WORKSPACE_DIR/server" ci`.

Có sẵn `../junctura-dxos` (hoặc đặt `JUNCTURA_DXOS_DIR`) thì `npm test` còn đối chiếu hợp đồng với bộ kiểm tra của chính Junctura.

### Dựng môi trường demo

```sh
# 1. Trong thư mục junctura-dxos
npm run setup
npm run local:up
npm run directory:provision

# 2. Trong repo này
npm run demo:setup
```

`demo:setup` cần thuộc tính `subject_id` do `directory:provision` chuẩn bị trong Directory để liên kết tài khoản người bệnh với định danh đã xác minh. Chỉ quản trị viên được xem và sửa thuộc tính này.

`demo:setup` tạo 55 tài khoản demo, đăng ký 5 ứng dụng, công bố 6 năng lực và cấp quyền gọi theo bảng trên; chạy lại nhiều lần vẫn an toàn. Chi tiết, cổng và file sinh ra: [`demo/README.md`](demo/README.md). Sau đó chạy từng ứng dụng theo README của nó, ví dụ [junctura-clinic](https://github.com/vku2-open-source-2026/junctura-clinic#readme).

> Chạy cả bộ (Workspace với gói Y tế và năm ứng dụng) bằng một lệnh `docker compose`:
> xem [docs/SUITE.md](docs/SUITE.md) và [`suite.json`](suite.json).

Archive Health `0.6.0` chứa pack Workspace `health@0.2.0`. Gói này định nghĩa biểu mẫu, vai, đơn vị và BPMN. Luồng bốn vai mở hồ sơ trong Workspace. Luồng Clinic → Hospital dùng phiếu chuyển tuyến và kiểm tra quyền qua Core.

### Lệnh thường dùng

| Lệnh | Tác dụng |
| --- | --- |
| `npm run check` | Kiểm tra cú pháp mã nguồn và tính hợp lệ của hợp đồng |
| `npm run check:reuse` | Kiểm tra tuân thủ REUSE 3.3 (cần `pip install -r requirements-reuse.txt`) |
| `npm test` | Hợp đồng, dữ liệu mẫu, logic dựng demo |
| `npm run demo:setup` | Dựng môi trường demo trên Junctura DX-OS |
| `npm run ui:install` · `ui:test` · `ui:build` | Cài, kiểm thử, build thư viện giao diện |
| `npm run ui:preview` | Trang xem thử mọi thành phần giao diện |

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Hợp đồng, công cụ demo, dữ liệu mẫu | Node.js 24 (JavaScript ESM) |
| Thư viện giao diện | React 19, Vite, TypeScript, Tailwind |
| SDK Tầng 1 | [`@junctura/server-client`](https://www.npmjs.com/package/@junctura/server-client) |
| Đóng gói, CI | npm, GitHub Actions |

Thư viện bên thứ ba được khai trong `package.json` và `package-lock.json`, cài từ registry; không chép mã nguồn của chúng vào repo. Phiên bản và giấy phép: [THIRD-PARTY.md](THIRD-PARTY.md).

## Tài liệu

Tham chiếu chi tiết: [API](docs/API.md) · [Cấu hình](docs/CONFIGURATION.md) · [Kiểm thử](docs/TESTING.md)

| | |
| --- | --- |
| [docs/SUITE.md](docs/SUITE.md) | Bộ Junctura Suite: bảng phiên bản, dựng cả bộ, luồng chuyển tuyến, nghiệm thu mức 3 |
| [docs/new-app.md](docs/new-app.md) | Dựng một ứng dụng Tầng 3 mới, từng bước |
| [docs/APPS.md](docs/APPS.md) | Tính năng và dữ liệu của từng ứng dụng; ranh giới phần AI |
| [docs/DESIGN.md](docs/DESIGN.md) | Nguyên tắc thiết kế, quy tắc an toàn hiển thị |
| [docs/UX.md](docs/UX.md) | Người dùng, luồng việc, bố cục |
| [contracts/README.md](contracts/README.md) | Quy tắc hợp đồng và cách đổi hợp đồng |
| [seed/README.md](seed/README.md) | Bộ sinh dữ liệu mẫu giả lập |
| [demo/README.md](demo/README.md) | Môi trường demo, cổng, file sinh ra |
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
portal/      Cổng Junctura Health cũ, đã ngừng; đã được thay bằng Junctura Workspace (xem portal/README.md)
seed/        bộ sinh dữ liệu mẫu giả lập, xác định theo seed
demo/        dựng môi trường demo trên Junctura DX-OS
docs/        thiết kế, UX, tính năng từng ứng dụng, hướng dẫn dựng app mới
tests/       kiểm thử hợp đồng, dữ liệu mẫu, demo
scripts/     kiểm tra cú pháp và tuân thủ REUSE
```

Dữ liệu mẫu là **50 người bệnh giả lập ở Đà Nẵng** do [`seed/`](seed/README.md) sinh ra; không có thông tin người thật.

## Kiểm thử

```sh
npm run check         # cú pháp và hợp đồng
npm run check:reuse   # REUSE 3.3
npm test              # hợp đồng, dữ liệu mẫu, demo
npm run ui:test       # thư viện giao diện
```

GitHub Actions chạy cả bốn lệnh ở mỗi Pull Request.

## Đóng góp

Mọi đóng góp đều được hoan nghênh. Báo lỗi và đề xuất tại [Issues](https://github.com/vku2-open-source-2026/junctura-health/issues); lỗ hổng bảo mật báo theo [SECURITY.md](SECURITY.md). Trước khi gửi Pull Request, đọc [CONTRIBUTING.md](CONTRIBUTING.md) và [Quy tắc ứng xử](CODE_OF_CONDUCT.md). Commit theo chuẩn Conventional Commits và không bao giờ commit tệp `.env` hay khóa bí mật. Lịch sử thay đổi: [CHANGELOG.md](CHANGELOG.md).

## Giấy phép

Junctura Health là phần mềm tự do, phát hành theo [Apache License 2.0](LICENSE), một giấy phép nguồn mở được OSI phê chuẩn — Copyright 2026 Junctura Contributors. Bạn được dùng, sửa đổi và phân phối lại (kể cả cho mục đích thương mại), miễn là giữ lại thông báo bản quyền và giấy phép, ghi rõ các thay đổi; giấy phép cũng cấp quyền sử dụng bằng sáng chế liên quan và không kèm bảo hành.

<!-- REUSE-IgnoreStart -->
- Mỗi tệp mã nguồn đều ghi giấy phép bằng tiêu đề [SPDX](https://spdx.dev/) (`SPDX-License-Identifier: Apache-2.0`); các tệp không chứa được chú thích (JSON, dữ liệu) được khai báo trong [REUSE.toml](REUSE.toml). Dự án tuân thủ chuẩn [REUSE 3.3](https://reuse.software/), kiểm tra bằng `reuse lint`.
<!-- REUSE-IgnoreEnd -->
- Toàn văn giấy phép: [LICENSE](LICENSE) · thông báo bản quyền: [NOTICE](NOTICE).
- Thành phần bên thứ ba giữ giấy phép riêng và đều là giấy phép nguồn mở; chúng được khai trong `package.json`, cài từ registry, không chép hay sửa mã nguồn. Danh sách, phiên bản và giấy phép tại [THIRD-PARTY.md](THIRD-PARTY.md).
