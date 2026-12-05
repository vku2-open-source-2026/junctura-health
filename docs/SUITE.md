<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Junctura Suite v0.6.0

Bộ phát hành của Junctura gồm Tầng 1 (DX-OS), Tầng 2 (Workspace), gói ngành Y tế
(`junctura-health`, Tầng 3) và năm ứng dụng Tầng 3. [`suite.json`](../suite.json) ghi chính xác
phiên bản từng thành phần. [`compose.suite.yaml`](../compose.suite.yaml) dựng Workspace cùng
năm ứng dụng từ các checkout tương ứng.

Từ `v0.6.0`, cả tám repo dùng một số phiên bản nguồn chung cho mỗi đợt phát hành Junctura Suite. Bảng dưới đây ghi cùng một phiên bản và tag `v0.6.0` cho Core, Workspace, Health và năm ứng dụng. Pack `health@0.2.0` trong `pack/` và các thư viện npm phát hành riêng có phiên bản của chúng. [Suite 2026.12](https://github.com/vku2-open-source-2026/junctura-health/releases/tag/v0.3.0) giữ bộ tag đã công bố trước đó.

Khi đã phát hành đủ các thành phần, tải archive và tệp `.sha256` từ trang Releases của từng repo. Sau khi kiểm checksum và giải nén, đặt các thư mục cạnh nhau với tên repo như `junctura-dxos` và `junctura-workspace` để Compose tìm được các đường dẫn mặc định.

## Phiên bản

| Thành phần | Repo | Phiên bản | Vai trò | Ảnh |
| --- | --- | --- | --- | --- |
| Junctura DX-OS | `vku2-open-source-2026/junctura-dxos` | 0.6.0 | core | `ghcr.io/vku2-open-source-2026/junctura-core:v0.6.0`, `ghcr.io/vku2-open-source-2026/junctura-console:v0.6.0` |
| Junctura Workspace | `vku2-open-source-2026/junctura-workspace` | 0.6.0 | workspace | dựng từ mã nguồn |
| Gói Y tế | `vku2-open-source-2026/junctura-health` | 0.6.0 | pack | dựng từ mã nguồn |
| Clinic | `vku2-open-source-2026/junctura-clinic` | 0.6.0 | app | dựng từ mã nguồn |
| Hospital | `vku2-open-source-2026/junctura-hospital` | 0.6.0 | app | dựng từ mã nguồn |
| Pharmacy | `vku2-open-source-2026/junctura-pharmacy` | 0.6.0 | app | dựng từ mã nguồn |
| Insurance | `vku2-open-source-2026/junctura-insurance` | 0.6.0 | app | dựng từ mã nguồn |
| MyHealth | `vku2-open-source-2026/junctura-myhealth` | 0.6.0 | app | dựng từ mã nguồn |

`suite.json` được kiểm bằng [`schemas/suite.schema.json`](../schemas/suite.schema.json)
trong `tests/suite.test.mjs`. Bài test xác nhận phiên bản Suite và tám thành phần cùng khớp `package.json` của Health, mỗi repo xuất hiện một lần, và ảnh GHCR của DX-OS mang cùng tag.

## Mã nguồn và giấy phép của bản phân phối

- Tải mã nguồn và tệp `.sha256` từ Releases của tám repo trong bảng. Các gói chứa `LICENSE`, `NOTICE`, `REUSE.toml` và `THIRD-PARTY.md`. Cài phụ thuộc theo lockfile từ registry để dựng lại; Compose lấy các image hạ tầng từ upstream.
- Sau khi build, Workspace và các app Y tế phục vụ giấy phép cùng bản web ở `/notices/`. Workspace, Health Portal, Clinic, Pharmacy, Insurance và MyHealth dùng `THIRD-PARTY-NOTICES.txt` tại đó. Hospital có `/notices/index.json`. Console phục vụ `/THIRD-PARTY-NOTICES.txt`.
- Clinic và bộ sinh Health chia sẻ [danh mục chẩn đoán mẫu](../seed/catalog/diagnoses.json) theo Apache-2.0. Mã `DEMO-` dành cho hồ sơ giả lập. Xem [nguồn thuật toán và phụ thuộc](../THIRD-PARTY.md#5-dữ-liệu-và-chuẩn-mã), [đối chiếu tiêu chí OLP](https://github.com/vku2-open-source-2026/junctura-dxos/blob/main/docs/OLP_REQUIREMENTS.md) và [thể lệ PoF của VFOSSA](https://www.vfossa.vn/tin-tuc/the-le-olp-phan-mem-nguon-mo-nam-2026-760.html).

## Dựng cả bộ

### Chuẩn bị

- Node.js 24, Docker và Docker Compose.
- `network_mode: host` yêu cầu Docker Engine trên Linux hoặc Docker Desktop 4.34 trở lên
  chạy container Linux và bật **Settings → Resources → Network → Enable host networking**.
  [Tài liệu Docker](https://docs.docker.com/engine/network/drivers/host/)
- Các repo `junctura-dxos`, `junctura-workspace` và năm repo ứng dụng nằm **cạnh** repo này.
  Riêng Workspace có thể trỏ chỗ khác bằng `WORKSPACE_DIR`.
- Năm repo ứng dụng có `Dockerfile` ở gốc; kiểm tra trước khi build.
- Một Junctura DX-OS đang chạy. `compose.suite.yaml` **không nhúng** stack DX-OS; nó chỉ
  tham chiếu Gateway qua biến `JUNCTURA_URL`.

```sh
# Trong junctura-dxos: dựng Tầng 1
npm run setup
npm run local:up
npm run directory:provision

# Trong repo này: tạo tài khoản, ứng dụng, hợp đồng và dữ liệu mẫu
npm run demo:setup
npm run demo:seed
```

Cả hai lệnh mặc định dùng tenant `production`. Khi dùng tenant khác, truyền cùng `--tenant` cho cả hai.

### Tệp môi trường riêng

Không có bí mật nào trong `compose.suite.yaml`. Mỗi service đọc một tệp riêng, không commit:
`.env.suite.workspace`, `.env.suite.clinic`, `.env.suite.hospital`, `.env.suite.myhealth`,
`.env.suite.pharmacy`, `.env.suite.insurance`. Thiếu tệp nào, Compose dừng trước khi dựng.
Chép các tệp do `demo:setup` sinh:

```sh
cp .junctura/demo/junctura-health-portal.env .env.suite.workspace
cp .junctura/demo/junctura-clinic.env        .env.suite.clinic
cp .junctura/demo/junctura-hospital.env      .env.suite.hospital
cp .junctura/demo/junctura-myhealth.env      .env.suite.myhealth
cp .junctura/demo/junctura-pharmacy.env      .env.suite.pharmacy
cp .junctura/demo/junctura-insurance.env     .env.suite.insurance
```

Workspace API đọc `OIDC_WEB_CLIENT_ID=health-portal-web` và dùng `JUNCTURA_ISSUER` làm
địa chỉ xác thực. Compose gắn `.junctura/demo/workspace.config.json` vào Workspace để trình
duyệt dùng cùng client và địa chỉ xác thực. Nếu đã chuẩn bị demo trước đó, chạy lại
`npm run demo:setup` với đúng tenant rồi chép lại tệp môi trường.

Tệp `.env.suite.hospital` nhận `JUNCTURA_UNIT=benh-vien-x` từ `demo:setup`. Bản Hospital
có hỗ trợ đọc theo đơn vị và `demo:seed` dùng phạm vi tùy chọn `hospital-data-unit` trong
Keycloak để đọc và ghi dữ liệu theo cùng đơn vị. Với demo đã có, chạy lại `demo:setup`,
chép lại tệp môi trường Hospital và chạy `demo:seed` cho cùng tenant. Xem [hướng dẫn demo](../demo/README.md).

Biến chung đặt trên dòng lệnh (hoặc trong `.env` của Compose), không đặt trong tệp riêng:

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `DXOS_PORT` | `8080` | Cổng Gateway Tầng 1 trên `127.0.0.1` mà Workspace và các app gọi tới |
| `WORKSPACE_DIR` | `../junctura-workspace` | Checkout Workspace để build |
| `WORKSPACE_CONFIG` | `./.junctura/demo/workspace.config.json` | Cấu hình trình duyệt do `demo:setup` tạo. Với demo `--isolated`, trỏ tới tệp trong `.junctura/demo/<tenant>/` |
| `WORKSPACE_API_PORT` | `5190` | Cổng Workspace API trên loopback |
| `HEALTH_DIR` | `.` (repo này) | Thư mục `junctura-health` gắn chỉ đọc cho các app hiện tại |
| `DEMO_APP_DIRECTORY` | `$HEALTH_DIR/.junctura/demo/app-ids` | Thư mục `demo:setup` sinh cho Hospital và MyHealth với thư mục con `demo/`, chứa ID ứng dụng và ánh xạ định danh demo. Với `--isolated`, chọn thư mục trong tenant tương ứng. |
| `CLINIC_PORT`, `HOSPITAL_PORT`, `MYHEALTH_PORT`, `PHARMACY_PORT`, `INSURANCE_PORT` | 5181–5185 | Cổng của năm ứng dụng trên loopback |

### Lệnh

```sh
docker compose -f compose.suite.yaml up -d --build
```

| Dịch vụ | Địa chỉ |
| --- | --- |
| Workspace (Tầng 2, dùng gói Y tế) | <http://127.0.0.1:5180> |
| Clinic | <http://127.0.0.1:5181> |
| Hospital | <http://127.0.0.1:5182> |
| MyHealth | <http://127.0.0.1:5183> |
| Pharmacy | <http://127.0.0.1:5184> |
| Insurance | <http://127.0.0.1:5185> |

Workspace dùng gói Y tế tại [`../pack`](../pack) qua `JUNCTURA_PACK_DIR=/packs/health`; đổi
gói chỉ cần đổi thư mục gắn vào `workspace-api`. Workspace API và các ứng dụng được cấu hình
lắng nghe trên loopback của mạng host. Caddy của Workspace dùng cổng 5180 theo mặc định.

Dừng bộ:

```sh
docker compose -f compose.suite.yaml down
```

Dữ liệu nghiệp vụ nằm ở Tầng 1. Compose Suite chỉ gắn thư mục cấu hình và dữ liệu mẫu để đọc, nên dừng Suite không xoá hồ sơ đã ghi qua Core.

## Luồng chuyển tuyến để demo

Mở năm ứng dụng ở các cổng trên; mật khẩu demo nằm trong `.junctura/demo/accounts.env`
(không commit, không dán vào tài liệu).

Sau khi chạy `demo:setup`, triển khai quy trình tiếp nhận `junctura_hospital_intake_v1`
trên DX-OS local bằng lệnh sau trong thư mục `junctura-hospital`:

```sh
npm run workflow:setup
```

Lệnh dùng cấu hình Hospital do demo sinh. Đặt `JUNCTURA_HEALTH_DIR` nếu repo Health ở vị trí khác.
Sau khi lệnh in mã định nghĩa, người vận hành gắn chính sách cho đúng phiên bản định nghĩa,
gồm đơn vị mặc định, các đơn vị được phép và nhóm bác sĩ `hospital-physicians`.

1. **MyHealth** (`benhnhan.an`): cấp đồng thuận cho Bệnh viện xem hồ sơ với mục đích điều trị.
2. **Clinic** (`ysi.tramyte`): mở hồ sơ người bệnh An, tạo phiếu chuyển tuyến; Clinic ghi
   phiếu vào `clinic_referrals` trên DX-OS, cập nhật hồ sơ người bệnh và ghi nhật ký.
3. **Hospital** (`bacsi.benhvien`): vào **Tiếp nhận** và tra cứu mã phiếu theo người bệnh.
   Hospital gọi năng lực `referral-summary` của Clinic qua DX-OS. DX-OS kiểm tra đồng thuận
   và ghi nhật ký. Bước này cần bật PKI và `C4A_ENABLED` theo [hướng dẫn demo](../demo/README.md).
4. **Hospital**: đối chiếu thông tin, xác nhận danh tính và tiếp nhận người bệnh. Hospital
   khởi chạy quy trình tiếp nhận trên DX-OS.
5. **MyHealth**: người bệnh xem ai đã xem dữ liệu, đánh dấu lượt lạ và phản hồi lần cấp cứu.

Gói Y tế có quy trình BPMN `chuyentuyen` cho loại hồ sơ `chuyen-tuyen`. Trong **Workspace**, trạm y tế mở hồ sơ, bệnh viện tiếp nhận rồi khám, và trạm gửi phản hồi. Cài và kích hoạt pack theo [Runbook Workspace](https://github.com/vku2-open-source-2026/junctura-workspace/blob/main/docs/RUNBOOK.md) trước khi mở ca bằng chế độ same-client. Phiếu tạo ở Clinic đi theo luồng Clinic → Hospital ở trên.

## Chạy nghiệm thu mức 3

Mức 3 bật đủ Tầng 1, Workspace với gói Y tế và năm app. `scripts/suite-acceptance.sh`
kiểm liên thông qua API trên host tạm, dùng cổng 5280–5285, ghi bằng chứng đã lọc vào
`evidence/<run>/` và cập nhật
[`SUITE-ACCEPTANCE.md`](SUITE-ACCEPTANCE.md). Chạy `bash scripts/suite-acceptance.sh
--self-check` để kiểm cấu hình mà không cần Docker. Trình tự nghiệm thu thủ công:

1. Trong `junctura-dxos`: `npm run setup`, `npm run local:up`; xác nhận Gateway trả lời ở
   `JUNCTURA_URL`.
2. Trong repo này: `npm run demo:setup`, `npm run demo:seed`; kiểm `.junctura/demo/*.env`
   tồn tại nhưng không bị commit.
3. Chuẩn bị sáu tệp `.env.suite.*` như trên và dựng:
   `docker compose -f compose.suite.yaml up -d --build`.
4. Kiểm cả sáu dịch vụ trả lời qua loopback: `curl -fsS http://127.0.0.1:5180/`,
   `...:5181/api/config`, `...:5182/api/config`, `...:5183/api/config`,
   `...:5184/healthz`, `...:5185/healthz`.
5. Chạy luồng chuyển tuyến ở mục trên từ đầu đến cuối, gồm cả huỷ đồng thuận ở MyHealth rồi
   gọi lại năng lực để thấy Tầng 1 từ chối.
6. Kiểm nhật ký: Workspace (Điều hành) và Console DX-OS thấy lượt gọi năng lực, quyết định
   bước và sự kiện nghiệp vụ; chuỗi băm xác minh được.
7. Xoá và tạo lại container một app, ví dụ
   `docker compose -f compose.suite.yaml up -d --force-recreate clinic`, rồi mở lại: dữ liệu
   nghiệp vụ vẫn còn vì nằm ở Tầng 1.
8. Chạy `npm test` để kiểm manifest và bộ test Health. Trong checkout Git, chạy thêm `npm run check`.

Phần cung cấp năng lực (bước 3 của luồng) cần thêm chứng chỉ PKI và `C4A_ENABLED` như
[`demo/README.md`](../demo/README.md) hướng dẫn; đây là cấu hình của DX-OS, không phải bí mật
trong compose.

## Ghi chú

- Cổng và tệp env của từng app lấy đúng theo compose/Dockerfile của repo tương ứng; đổi cổng
  bằng biến `*_PORT` nhưng phải cập nhật origin PKCE đã đăng ký nếu đổi cổng công khai.
- Không commit tệp `.env.suite.*` đã điền (mẫu `.env.suite.example` thì có), `.junctura/`,
  chứng chỉ hay khoá. `compose.suite.yaml` không chứa giá trị bí mật nào.
## Phát hành đồng bộ

1. Chọn một SemVer mới lớn hơn bản Suite đang công bố. Cập nhật package version ở cả tám repo, changelog tương ứng và `suite.json` cùng một số phiên bản.
2. Kiểm từ bản đóng gói và chờ CI của các commit định phát hành. Phát hành DX-OS, Workspace và năm ứng dụng cùng tag `vX.Y.Z`.
3. Gắn tag Health `vX.Y.Z` sau cùng. Workflow Health kiểm rằng cả bảy repo còn lại có release công khai với archive, checksum và `package.json` đúng phiên bản trước khi phát hành bộ Suite.
