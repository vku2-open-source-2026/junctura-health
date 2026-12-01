<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Junctura Suite 2026.12

Bộ phát hành của Junctura gồm Tầng 1 (DX-OS), Tầng 2 (Workspace), gói ngành Y tế
(`junctura-health`, Tầng 3) và năm ứng dụng Tầng 3. [`suite.json`](../suite.json) ghi chính xác
phiên bản từng thành phần đã kiểm chung; [`compose.suite.yaml`](../compose.suite.yaml)
dựng Workspace cùng năm ứng dụng dựa trên tệp đó.

## Phiên bản

| Thành phần | Repo | Phiên bản | Vai trò | Ảnh |
| --- | --- | --- | --- | --- |
| Junctura DX-OS | `vku2-open-source-2026/junctura-dxos` | 0.3.0 | core | `ghcr.io/vku2-open-source-2026/junctura-core:v0.3.0`, `ghcr.io/vku2-open-source-2026/junctura-console:v0.3.0` |
| Junctura Workspace | `vku2-open-source-2026/junctura-workspace` | 0.1.0 | workspace | dựng từ mã nguồn |
| Gói Y tế | `vku2-open-source-2026/junctura-health` | 0.1.0 | pack | dựng từ mã nguồn |
| Clinic | `vku2-open-source-2026/junctura-clinic` | 0.2.0 | app | dựng từ mã nguồn |
| Hospital | `vku2-open-source-2026/junctura-hospital` | 0.2.0 | app | dựng từ mã nguồn |
| Pharmacy | `vku2-open-source-2026/junctura-pharmacy` | 0.2.0 | app | dựng từ mã nguồn |
| Insurance | `vku2-open-source-2026/junctura-insurance` | 0.2.0 | app | dựng từ mã nguồn |
| MyHealth | `vku2-open-source-2026/junctura-myhealth` | 0.2.0 | app | dựng từ mã nguồn |

`suite.json` được kiểm bằng [`schemas/suite.schema.json`](../schemas/suite.schema.json)
trong `tests/suite.test.mjs`: phiên bản bộ theo CalVer, phiên bản thành phần theo SemVer,
không trùng repo, và các ảnh GHCR của DX-OS đúng tag phát hành.

## Dựng cả bộ

### Chuẩn bị

- Node.js 24, Docker và Docker Compose.
- Các repo `junctura-dxos`, `junctura-workspace` và năm repo ứng dụng nằm **cạnh** repo này.
  Riêng Workspace có thể trỏ chỗ khác bằng `WORKSPACE_DIR`.
- Năm repo ứng dụng có `Dockerfile` ở gốc; kiểm tra trước khi build.
- Một Junctura DX-OS đang chạy. `compose.suite.yaml` **không nhúng** stack DX-OS; nó chỉ
  tham chiếu Gateway qua biến `JUNCTURA_URL`.

```sh
# Trong junctura-dxos: dựng Tầng 1
npm run setup
npm run local:up

# Trong repo này: tạo tài khoản, ứng dụng, hợp đồng và dữ liệu mẫu
npm run demo:setup
npm run demo:seed
```

### Tệp môi trường riêng

Không có bí mật nào trong `compose.suite.yaml`. Mỗi service đọc một tệp riêng, không commit:
`.env.suite.workspace`, `.env.suite.clinic`, `.env.suite.hospital`, `.env.suite.myhealth`,
`.env.suite.pharmacy`, `.env.suite.insurance`. Thiếu tệp nào, Compose dừng trước khi dựng.
[`../.env.suite.example`](../.env.suite.example)
mô tả mọi biến; cách nhanh nhất là chép tệp `demo:setup` đã sinh:

```sh
cp .junctura/demo/junctura-health-portal.env .env.suite.workspace
cp .junctura/demo/junctura-clinic.env        .env.suite.clinic
cp .junctura/demo/junctura-hospital.env      .env.suite.hospital
cp .junctura/demo/junctura-myhealth.env      .env.suite.myhealth
cp .junctura/demo/junctura-pharmacy.env      .env.suite.pharmacy
cp .junctura/demo/junctura-insurance.env     .env.suite.insurance
```

Biến chung đặt trên dòng lệnh (hoặc trong `.env` của Compose), không đặt trong tệp riêng:

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `JUNCTURA_URL` | `http://host.docker.internal:8080` | Gateway Tầng 1 mà container gọi tới |
| `JUNCTURA_ISSUER_INTERNAL` | `http://host.docker.internal:8080/identity/realms/junctura` | Nơi container lấy khoá xác thực token; đặt cùng `JUNCTURA_URL` khi Gateway ở địa chỉ khác |
| `WORKSPACE_DIR` | `../junctura-workspace` | Checkout Workspace để build |
| `HEALTH_DIR` | `.` (repo này) | Thư mục `junctura-health` gắn chỉ đọc cho các app hiện tại |
| `*_PORT` | 5180–5185 | Cổng công bố, luôn trên `127.0.0.1` |

### Lệnh

```sh
JUNCTURA_URL=http://host.docker.internal:8080 \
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
gói chỉ cần đổi thư mục gắn vào `workspace-api`. Backend của Workspace và các app chỉ lắng nghe
trong mạng Compose; máy chủ chỉ công bố cổng trên loopback.

Dừng bộ:

```sh
docker compose -f compose.suite.yaml down
```

Thêm `-v` sẽ xoá các volume tạm còn khai trong compose (Clinic/MyHealth). Dữ liệu nghiệp vụ nằm
ở Tầng 1 và không bị ảnh hưởng; app Tầng 3 không dùng SQLite hay volume để lưu dữ liệu nghiệp vụ.

## Luồng chuyển tuyến để demo

Mở năm ứng dụng ở các cổng trên; mật khẩu demo nằm trong `.junctura/demo/accounts.env`
(không commit, không dán vào tài liệu).

1. **MyHealth** (`benhnhan.an`): cấp đồng thuận cho Bệnh viện xem hồ sơ với mục đích điều trị.
2. **Clinic** (`ysi.tramyte`): mở hồ sơ người bệnh An, tạo phiếu chuyển tuyến; Clinic ghi
   `clinic_referrals` và gọi Workspace mở hồ sơ `chuyen-tuyen`.
3. **Hospital** (`bacsi.benhvien`): nhận thông báo tức thời và thấy hồ sơ trong việc của nhóm
   `benh-vien` trên Workspace.
4. Hospital xin vé `referral-summary`; Tầng 1 kiểm đồng thuận và ghi nhật ký, Clinic đổi vé
   rồi trả dữ liệu tối thiểu. Cần bật phần cung cấp năng lực của Clinic/Hospital (PKI và
   `C4A_ENABLED` theo [`demo/README.md`](../demo/README.md)); nếu chưa bật, luồng vẫn mở và
   hoàn tất hồ sơ được nhưng bước tóm tắt dữ liệu bị bỏ qua.
5. Hospital chọn **Nhận** (hoặc **Trả lại** kèm lý do): hoàn tất bước trên Workspace, hồ sơ
   ghi nhận tiếp nhận; trả lại thì hồ sơ về trạm.
6. **Workspace** với tài khoản Sở Y tế: xem Điều hành, đối soát nhật ký chuỗi băm, hậu kiểm
   truy cập khẩn cấp.
7. **MyHealth**: người bệnh xem ai đã xem dữ liệu, đánh dấu lượt lạ và phản hồi lần cấp cứu.

Tắt Clinic và Hospital: bước 2, 3 và 5 làm thẳng trong Workspace, bước 4 bỏ qua; hồ sơ vẫn
chạy đủ trạng thái.

## Chạy nghiệm thu mức 3

Mức 3 bật đủ Tầng 1, Workspace với gói Y tế và năm app. `scripts/suite-acceptance.sh`
làm tự động trình tự dưới đây trên host tạm, dùng cổng 5280–5285 để không đụng portal
đang chạy ở 5180–5185, ghi bằng chứng đã lọc vào `evidence/<run>/` và cập nhật
[`SUITE-ACCEPTANCE.md`](SUITE-ACCEPTANCE.md). Chạy `bash scripts/suite-acceptance.sh
--self-check` để kiểm cấu hình mà không cần Docker. Trình tự để orchestrator chạy thật:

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
8. Chạy lại `npm test` (gồm kiểm `suite.json`) và `npm run check`.

Phần cung cấp năng lực (bước 4 của luồng) cần thêm chứng chỉ PKI và `C4A_ENABLED` như
[`demo/README.md`](../demo/README.md) hướng dẫn; đây là cấu hình của DX-OS, không phải bí mật
trong compose.

## Ghi chú

- Cổng và tệp env của từng app lấy đúng theo compose/Dockerfile của repo tương ứng; đổi cổng
  bằng biến `*_PORT` nhưng phải cập nhật origin PKCE đã đăng ký nếu đổi cổng công khai.
- Không commit tệp `.env.suite.*` đã điền (mẫu `.env.suite.example` thì có), `.junctura/`,
  chứng chỉ hay khoá. `compose.suite.yaml` không chứa giá trị bí mật nào.
- Phiên bản trong `suite.json` là nguồn sự thật cho bộ; nâng một thành phần phải cập nhật
  `suite.json`, kiểm lại bằng `npm test` rồi mới phát hành đợt mới.
