<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Junctura Suite v0.6.0

Bộ phát hành Junctura gồm Tầng 1 (DX-OS), Tầng 2 (Workspace), gói Y tế
(`junctura-health`, Tầng 3) và năm ứng dụng Tầng 3. [`suite.json`](../suite.json) ghi
phiên bản cụ thể của từng thành phần. Dùng [`compose.suite.yaml`](../compose.suite.yaml)
để build Workspace và năm ứng dụng từ các checkout tương ứng.

Từ `v0.6.0`, cả tám repo dùng chung phiên bản mã nguồn trong mỗi đợt phát hành Junctura Suite.
Bảng dưới đây ghi phiên bản và tag `v0.6.0` cho Core, Workspace, Health và năm ứng dụng.
Pack `health@0.2.0` trong `pack/` và các thư viện npm phát hành độc lập vẫn dùng phiên bản riêng.
[Suite 2026.12](https://github.com/vku2-open-source-2026/junctura-health/releases/tag/v0.3.0)
giữ nguyên các tag đã công bố.

Khi đủ các bản phát hành, tải archive và tệp `.sha256` từ trang Releases của từng repo.
Kiểm tra checksum rồi giải nén. Đặt các thư mục cạnh nhau và đặt tên theo repo, ví dụ
`junctura-dxos` và `junctura-workspace`, để Compose tìm đúng đường dẫn mặc định.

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

`tests/suite.test.mjs` dùng [`schemas/suite.schema.json`](../schemas/suite.schema.json)
để kiểm tra `suite.json`. Bài test đối chiếu phiên bản Suite và tám thành phần với
`package.json` của Health, kiểm tra mỗi repo xuất hiện đúng một lần và kiểm tra
các image GHCR của DX-OS dùng cùng tag.

## Mã nguồn và giấy phép của bản phân phối

- Tải mã nguồn và tệp `.sha256` từ trang Releases của tám repo trong bảng. Các gói chứa
  `LICENSE`, `NOTICE`, `REUSE.toml` và `THIRD-PARTY.md`. Để build lại, cài các gói phụ thuộc
  từ registry theo lockfile. Compose lấy image hạ tầng từ upstream.
- Sau khi build, Workspace và các app Y tế cung cấp giấy phép ở `/notices/` trên bản web.
  Workspace, Clinic, Pharmacy, Insurance và MyHealth dùng tệp
  `THIRD-PARTY-NOTICES.txt` trong thư mục này. Hospital dùng `/notices/index.json`.
  Console cung cấp tệp tại `/THIRD-PARTY-NOTICES.txt`.
- Clinic và bộ tạo dữ liệu mẫu của Health dùng chung
  [danh mục chẩn đoán mẫu](../seed/catalog/diagnoses.json) theo giấy phép Apache-2.0.
  Mã `DEMO-` dành cho hồ sơ giả lập. Xem [nguồn thuật toán và phụ thuộc](../THIRD-PARTY.md#4-dữ-liệu-và-chuẩn-mã).

## Dựng cả bộ

### Chuẩn bị

- Cài Node.js 24, Docker và Docker Compose.
- `network_mode: host` yêu cầu Docker Engine trên Linux hoặc Docker Desktop 4.34 trở lên
  chạy container Linux và bật **Settings → Resources → Network → Enable host networking**.
  [Tài liệu Docker](https://docs.docker.com/engine/network/drivers/host/)
- Đặt `junctura-dxos`, `junctura-workspace` và năm repo ứng dụng cạnh repo này.
  Nếu để Workspace ở chỗ khác, trỏ `WORKSPACE_DIR` tới thư mục đó.
- Trước khi build, kiểm tra thư mục gốc của cả năm repo ứng dụng đều có `Dockerfile`.
- Chạy riêng stack Junctura DX-OS trước. `compose.suite.yaml` chỉ tham chiếu Gateway
  qua `JUNCTURA_URL`.

```sh
# Trong junctura-dxos: dựng Tầng 1
npm run setup
npm run local:up
npm run directory:provision

# Trong repo này: tạo tài khoản, ứng dụng, hợp đồng và dữ liệu mẫu
npm run demo:setup
npm run demo:seed
```

Hai lệnh demo mặc định dùng tenant `production`. Nếu dùng tenant khác, truyền cùng
giá trị `--tenant` cho cả hai lệnh.

### Tệp môi trường riêng

`compose.suite.yaml` không chứa giá trị bí mật. Mỗi service đọc một tệp riêng.
Không commit các tệp `.env.suite.workspace`, `.env.suite.clinic`, `.env.suite.hospital`,
`.env.suite.myhealth`, `.env.suite.pharmacy`, `.env.suite.insurance`. Nếu thiếu tệp,
Compose sẽ dừng trước khi build. Chép các tệp mà `demo:setup` tạo bằng các lệnh sau.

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
duyệt dùng chung client và địa chỉ xác thực với API. Nếu đã chuẩn bị demo từ trước, chạy lại
`npm run demo:setup` với đúng tenant rồi chép lại tệp môi trường.

Tệp `.env.suite.hospital` nhận `JUNCTURA_UNIT=benh-vien-x` từ `demo:setup`. Hospital
hỗ trợ đọc dữ liệu theo đơn vị. `demo:seed` dùng scope tùy chọn `hospital-data-unit`
trong Keycloak để đọc và ghi dữ liệu theo cùng đơn vị. Nếu đã có demo, chạy lại `demo:setup`,
chép lại tệp môi trường Hospital rồi chạy `demo:seed` cho cùng tenant.
Xem [hướng dẫn demo](../demo/README.md).

Đặt các biến chung trên dòng lệnh hoặc trong `.env` của Compose. Không đặt các biến
này trong tệp môi trường riêng của từng service.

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

Workspace dùng gói Y tế tại [`../pack`](../pack) qua `JUNCTURA_PACK_DIR=/packs/health`.
Muốn dùng gói khác, chỉ cần đổi thư mục gắn vào `workspace-api`. Theo cấu hình này,
Workspace API và các ứng dụng lắng nghe trên loopback của mạng host. Caddy của Workspace
mặc định dùng cổng 5180.

Chạy lệnh sau để dừng Suite.

```sh
docker compose -f compose.suite.yaml down
```

Tầng 1 lưu dữ liệu nghiệp vụ. Compose Suite chỉ gắn thư mục cấu hình và dữ liệu mẫu
ở chế độ chỉ đọc. Khi dừng Suite, hồ sơ đã ghi qua Core vẫn còn.

## Luồng chuyển tuyến để demo

Mở năm ứng dụng ở các cổng trên. Mật khẩu demo nằm trong `.junctura/demo/accounts.env`.
Không commit tệp này hoặc dán mật khẩu vào tài liệu.

Sau khi chạy `demo:setup`, triển khai quy trình tiếp nhận `junctura_hospital_intake_v1`
trên DX-OS local. Chạy lệnh sau trong thư mục `junctura-hospital`:

```sh
npm run workflow:setup
```

Lệnh dùng cấu hình Hospital mà bộ demo tạo. Nếu repo Health ở vị trí khác, đặt
`JUNCTURA_HEALTH_DIR`. Sau khi lệnh in mã định nghĩa, người vận hành gắn chính sách
cho đúng phiên bản định nghĩa. Chính sách ghi rõ đơn vị mặc định, các đơn vị được phép
và nhóm bác sĩ `hospital-physicians`.

1. Trên MyHealth, người bệnh dùng tài khoản `benhnhan.an` để đồng ý cho bệnh viện xem
   hồ sơ phục vụ điều trị.
2. Trên Clinic, dùng tài khoản `ysi.tramyte` để mở hồ sơ người bệnh An và tạo phiếu
   chuyển tuyến. Clinic lưu phiếu vào `clinic_referrals` trên DX-OS, cập nhật hồ sơ
   người bệnh và ghi nhật ký.
3. Trên Hospital, dùng tài khoản `bacsi.benhvien` để vào **Tiếp nhận** và tra mã phiếu
   theo người bệnh. Hospital gọi năng lực `referral-summary` của Clinic qua DX-OS.
   DX-OS kiểm tra đồng thuận và ghi nhật ký. Bước này cần bật PKI và `C4A_ENABLED`
   theo [hướng dẫn demo](../demo/README.md).
4. Bác sĩ đối chiếu thông tin, xác nhận danh tính rồi tiếp nhận người bệnh trên Hospital.
   Ứng dụng khởi chạy quy trình tiếp nhận trên DX-OS.
5. Trên MyHealth, người bệnh kiểm tra ai đã xem dữ liệu, đánh dấu lượt truy cập lạ
   và gửi phản hồi về lần cấp cứu.

Gói Y tế có quy trình BPMN `chuyentuyen` cho loại hồ sơ `chuyen-tuyen`. Trong Workspace,
trạm y tế mở hồ sơ. Bệnh viện tiếp nhận rồi khám, sau đó trạm gửi phản hồi. Cài và kích hoạt
pack theo [Runbook Workspace](https://github.com/vku2-open-source-2026/junctura-workspace/blob/main/docs/RUNBOOK.md)
trước khi mở ca ở chế độ same-client. Phiếu tạo ở Clinic đi theo luồng Clinic → Hospital ở trên.

## Chạy nghiệm thu mức 3

Mức 3 chạy đủ Tầng 1, Workspace với gói Y tế và năm app. Script `scripts/suite-acceptance.sh`
kiểm tra các dịch vụ có làm việc được với nhau qua API trên host tạm, dùng các cổng 5280–5285.
Script ghi bằng chứng đã lọc vào `evidence/<run>/` và cập nhật
[`SUITE-ACCEPTANCE.md`](SUITE-ACCEPTANCE.md). Nếu chỉ cần kiểm tra cấu hình,
chạy `bash scripts/suite-acceptance.sh
--self-check`. Lệnh này chạy được khi chưa có Docker.

Để nghiệm thu thủ công, làm theo các bước sau.

1. Trong `junctura-dxos`, chạy `npm run setup` rồi chạy `npm run local:up`.
   Kiểm tra Gateway có phản hồi tại `JUNCTURA_URL`.
2. Trong repo này, chạy `npm run demo:setup` rồi chạy `npm run demo:seed`.
   Kiểm tra các tệp `.junctura/demo/*.env` đã có trên máy. Đảm bảo bạn chưa commit các tệp này.
3. Chuẩn bị sáu tệp `.env.suite.*` như trên rồi chạy
   `docker compose -f compose.suite.yaml up -d --build`.
4. Kiểm tra cả sáu dịch vụ có phản hồi qua loopback. Dùng `curl -fsS http://127.0.0.1:5180/`
   rồi kiểm tra các địa chỉ `...:5181/api/config`, `...:5182/api/config`, `...:5183/api/config`,
   `...:5184/healthz` và `...:5185/healthz`.
5. Chạy hết luồng chuyển tuyến ở mục trên. Sau đó hủy đồng thuận ở MyHealth rồi gọi
   lại năng lực để kiểm tra Tầng 1 từ chối.
6. Mở nhật ký ở mục Điều hành của Workspace và trong Console DX-OS. Kiểm tra cả hai
   nơi đều hiển thị lượt gọi năng lực, quyết định bước và sự kiện nghiệp vụ.
   Xác minh chuỗi băm.
7. Xoá và tạo lại container một app, ví dụ
   `docker compose -f compose.suite.yaml up -d --force-recreate clinic`. Mở lại app và
   kiểm tra dữ liệu nghiệp vụ vẫn còn. Tầng 1 lưu dữ liệu này.
8. Chạy `npm test` để kiểm manifest và bộ test Health. Trong checkout Git, chạy thêm `npm run check`.

Ở bước 3 của luồng, phần cung cấp năng lực cần thêm chứng chỉ PKI và `C4A_ENABLED`
trong cấu hình DX-OS. Xem cách thiết lập trong [`demo/README.md`](../demo/README.md).
Compose không giữ các giá trị này dưới dạng bí mật.

## Ghi chú

- Lấy cổng và tệp env của từng app theo compose/Dockerfile trong repo tương ứng.
  Dùng biến `*_PORT` để đổi cổng. Nếu đổi cổng công khai, cập nhật origin PKCE đã đăng ký.
- Không commit các tệp `.env.suite.*` đã điền, `.junctura/`, chứng chỉ hay khóa.
  Repo có sẵn tệp mẫu `.env.suite.example`. `compose.suite.yaml` không chứa giá trị bí mật.

## Phát hành đồng bộ

1. Chọn phiên bản SemVer cao hơn bản Suite đang công bố. Dùng cùng số phiên bản để cập nhật
   package version ở cả tám repo, changelog tương ứng và `suite.json`.
2. Kiểm tra từ bản đóng gói và chờ CI của các commit sắp phát hành chạy xong.
   Phát hành DX-OS, Workspace và năm ứng dụng với cùng tag `vX.Y.Z`.
3. Gắn tag `vX.Y.Z` cho Health sau cùng. Trước khi phát hành Suite, workflow của Health
   kiểm tra cả bảy repo còn lại đều có release công khai kèm archive, checksum và
   `package.json` đúng phiên bản.
