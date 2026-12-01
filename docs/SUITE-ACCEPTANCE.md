<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Nghiệm thu mức 3 — toàn bộ suite Y tế

Trang này ghi kết quả chạy thật của `scripts/suite-acceptance.sh`: Tầng 1 (DX-OS) trong
worktree tạm, Workspace với gói Y tế, và năm ứng dụng Tầng 3 (Clinic, Hospital, MyHealth,
Pharmacy, Insurance) trên cùng một host. Kết quả được cập nhật tự động giữa hai dấu
`suite-acceptance:results`.

## Cách chạy

```sh
bash scripts/suite-acceptance.sh --self-check   # kiểm cấu hình, không cần Docker
bash scripts/suite-acceptance.sh                # chạy thật rồi dọn stack
KEEP_STACKS=1 bash scripts/suite-acceptance.sh  # giữ stack để xem
```

Trình tự của một lần chạy:

1. Dựng DX-OS từ `DXOS_DIR` bằng `scripts/dev-stack.sh up` dưới
   `flock /tmp/jx-stack.lock` trong worktree `jx-*`, rồi chạy `directory:provision`
   và `env:provision` để có nhóm tenant, tài khoản vận hành và role Console.
2. Chạy `demo:setup` và `demo:seed` của repo này qua Gateway thật, tạo tài khoản, ứng
   dụng, năng lực, grant và dữ liệu mẫu.
3. Dựng Workspace từ `WORKSPACE_DIR`; nếu workspace có `scripts/acceptance-setup.mjs`
   thì dùng chính script đó để đăng ký ứng dụng và cài gói `health`, nếu không thì dùng
   credential của portal Health do `demo:setup` cấp.
4. Dựng năm app từ `CLINIC_DIR`, `HOSPITAL_DIR`, `MYHEALTH_DIR`, `PHARMACY_DIR`,
   `INSURANCE_DIR` theo `compose.suite.yaml`, env riêng sinh vào
   `.junctura/suite/<run>/` (mode 0600, đã gitignore).
5. Kiểm mỗi dịch vụ trả lời cổng health/config; chạy kịch bản API thật: Clinic tạo và
   đọc người bệnh, MyHealth đọc `/api/me` + `/api/consents`, tạo hồ sơ và cấp đồng thuận
   trên Core, rồi Hospital gọi `referral-summary`, Pharmacy gọi `prescription-verify`,
   Insurance gọi `claim-verify`. Bước cần PKI/C4A hoặc grant chưa cấu hình được ghi
   `SKIP` kèm lý do.
6. Dựng lại container Clinic và MyHealth, đọc lại bản ghi, hồ sơ và đồng thuận.
7. Ghi bằng chứng vào `evidence/<run>/` và cập nhật trang này.

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `DXOS_DIR` | `/home/nguyen/jx-acc-dxos` | Worktree DX-OS `jx-*` tạm |
| `DXOS_PORT` | `18080` | Cổng Gateway của DX-OS |
| `WORKSPACE_DIR` | `~/junctura-workspace` | Checkout Workspace |
| `CLINIC_DIR` … `INSURANCE_DIR` | `~/junctura-<app>` | Năm checkout ứng dụng |
| `HEALTH_DIR` | repo này | Nguồn `pack`, seed và demo |
| `SUITE_PORT_START` | `5280` | Cổng đầu của dải 5280–5285 trên loopback |
| `JUNCTURA_SUITE_TENANT` | `production` | Tenant của tài khoản demo (`production` hoặc `demo`) |
| `COMPOSE_PROJECT_NAME` | `jx-hl-l3-acc` | Phải bắt đầu bằng `jx-` |
| `RUN_ID` | thời gian UTC | Tên lần chạy, 1–32 chữ/số/gạch |
| `EVIDENCE_DIR` | `evidence/<run>` | Bằng chứng đã lọc |
| `SECRET_DIR` | `.junctura/suite/<run>` | Env và mật khẩu tạm, mode 0600 |
| `KEEP_STACKS` | `0` | `1` để không dọn stack sau khi chạy |

Không đặt cổng trong dải 5180–5185: đó là cổng của portal Health đang chạy trên host.

## Kết quả

<!-- suite-acceptance:results:start -->

Lần chạy: `20261201T040941Z` — 2026-12-01T04:15:31.841Z

### Môi trường

```text
run_id=20261201T040941Z
date_utc=2026-12-01T04:09:41Z
suite_version=2026.12
health_commit=bc6655f3989862d1752c92f2feec224ce39fe047
dxos_commit=fac1b07a4e1a7cf16297c54b4a5be03855059c1d
workspace_commit=962f4f6cbe11ded45b1c5a692a02c441d9401df7
clinic_commit=e2e32b361404af8a9bd18ca6870ed48485ac5236
hospital_commit=0797b603f51a62936bf6ca555e4ee67e17eaa1ed
myhealth_commit=d5627b927c6ae64236ae5deb1b95d8c56be78c90
pharmacy_commit=7b2a72e44a52c78655b94e40b95d42143d1f3781
insurance_commit=e123a09aa4ed610c8d061925b186822509f27ab8
node=v24.22.2
docker=Docker version 29.9.3, build 5457199
compose=5.7.0
tenant=production
dxos_url=http://127.0.0.1:18080
workspace_origin=http://127.0.0.1:5280
suite_ports=5280,5281,5282,5283,5284,5285
compose_project=jx-hl-l3-acc
```

### Bảng mức và vai trò

| Mức | Vai trò | Kết quả | Ghi chú |
| --- | --- | --- | --- |
| 1 | DX-OS | Đạt | dev-stack.sh up + healthcheck |
| 1 | DX-OS | Đạt | directory:provision (production) |
| 1 | DX-OS | Đạt | env:provision (production) |
| 2 | Demo | Đạt | demo:setup trên stack thật |
| 2 | Workspace | Đạt | đăng ký ứng dụng Workspace và cấu hình portal |
| 2 | Workspace | Đạt | cài và chọn gói Health |
| 2 | Dữ liệu | Đạt | demo:seed |
| 3 | Compose | Đạt | không có volume dữ liệu |
| 2 | Clinic | Đạt | nạp dữ liệu Clinic vào DX-OS qua /v2/data |
| 3 | Workspace | Đạt | GET /api/pack trên cổng 5280 |
| 3 | Clinic | Đạt | GET /api/config trên cổng 5281 |
| 3 | Hospital | Đạt | GET /api/config trên cổng 5282 |
| 3 | MyHealth | Đạt | GET /api/config trên cổng 5283 |
| 3 | Pharmacy | Đạt | GET /api/config trên cổng 5284 |
| 3 | Insurance | Đạt | GET /api/config trên cổng 5285 |
| 3 | Clinic | Đạt | POST + GET /api/patients (P0051) |
| 3 | Hospital | Bỏ qua | PKI/C4A hoặc grant chưa cấu hình (referrals_not_configured) |
| 3 | Pharmacy | Bỏ qua | PKI/C4A hoặc grant chưa cấu hình (unavailable) |
| 3 | Insurance | Bỏ qua | PKI/C4A hoặc grant chưa cấu hình (unavailable) |
| 3 | MyHealth | Đạt | PASS: /api/me + /api/consents (Core /v1/me/consents); PASS: PUT /api/profile; SKIP: chưa có application id để cấp đồng thuận |
| 3 | Dựng lại Clinic | Đạt | GET /api/patients/P0051 |
| 3 | Dựng lại MyHealth | Đạt | PASS: GET /api/me + /api/profile; SKIP: lần chạy trước không tạo đồng thuận |

### Chi tiết kiểm tra

#### scenario

| Kiểm tra | Kết quả | Chi tiết | Thời gian |
| --- | --- | --- | --- |
| Clinic tạo và đọc bản ghi người bệnh | Đạt | POST + GET /api/patients (P0051) | 11362 ms |
| MyHealth đọc /api/me và /api/consents qua Core | Đạt | /api/me + /api/consents (Core /v1/me/consents) | 187 ms |
| MyHealth tạo hồ sơ cá nhân | Đạt | PUT /api/profile | 48 ms |
| MyHealth cấp đồng thuận trên Core | Bỏ qua | chưa có application id để cấp đồng thuận | 3 ms |
| Hospital nhận chuyển tuyến qua Core | Bỏ qua | PKI/C4A hoặc grant chưa cấu hình (referrals_not_configured) | 139 ms |
| Pharmacy prescription-verify | Bỏ qua | PKI/C4A hoặc grant chưa cấu hình (unavailable) | 1020 ms |
| Insurance claim-verify | Bỏ qua | PKI/C4A hoặc grant chưa cấu hình (unavailable) | 612 ms |

#### recreate

| Kiểm tra | Kết quả | Chi tiết | Thời gian |
| --- | --- | --- | --- |
| Clinic đọc lại bản ghi sau khi dựng lại container | Đạt | GET /api/patients/P0051 | 5021 ms |
| MyHealth đọc lại hồ sơ sau khi dựng lại container | Đạt | GET /api/me + /api/profile | 270 ms |
| MyHealth đọc lại đồng thuận trên Core sau khi dựng lại container | Bỏ qua | lần chạy trước không tạo đồng thuận | 0 ms |

### Tổng hợp

- Đạt: 5
- Không đạt: 0
- Bỏ qua: 5
- Bằng chứng thô (đã lọc, không có token): `evidence/20261201T040941Z/`

<!-- suite-acceptance:results:end -->
