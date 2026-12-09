<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Môi trường demo

`npm run demo:setup` cấu hình hệ thống Junctura DX-OS đang chạy để thử kịch bản Junctura Health. Lệnh thực hiện mọi thao tác qua Gateway thật. Theo nguyên tắc tách vai của Junctura, người đề xuất và người duyệt dùng hai tài khoản khác nhau.

## Chuẩn bị

1. Clone `junctura-dxos` vào thư mục cùng cấp với repo này hoặc đặt `JUNCTURA_DXOS_DIR` trong `.env`. Chạy hai lệnh sau trong thư mục `junctura-dxos`:

   ```sh
   npm run setup
   npm run local:up
   ```

2. Chạy hai lệnh sau trong repo này:

   ```sh
   npm run demo:setup
   npm run demo:seed
   ```

Cả hai lệnh mặc định dùng tenant `production`. Nếu dùng `--tenant`, truyền cùng giá trị cho cả hai lệnh.

Bật Docker trước khi chạy các lệnh demo. Lệnh dùng trực tiếp công cụ vận hành của Junctura DX-OS (`scripts/lib/demo-stack.mjs`) từ thư mục bên cạnh, không chép mã sang repo này.

## Lệnh tạo ra gì

| Thành phần | Chi tiết |
| --- | --- |
| Tài khoản | 55 tài khoản từ `seed/legacy/accounts.json` (5 nhân viên, 50 người bệnh), cùng một mật khẩu demo |
| Ứng dụng | 5 ứng dụng (`health-clinic`, `health-hospital`, `health-myhealth`, `health-pharmacy`, `health-insurance`), mỗi ứng dụng có client backend và client web (PKCE) `health-<tên>-web` |
| Ứng dụng của Workspace | Tên `junctura-health-portal` là tên đăng ký cũ, hiện dùng cho Junctura Workspace (Tầng 2). Lệnh đăng ký ứng dụng này với client backend `health-portal-backend` và client web `health-portal-web`. Workspace dùng các client này để đăng nhập và gọi Tầng 1. Ứng dụng không công bố năng lực và không cấp grant. Giữ nguyên tên để các tệp `.env.suite.workspace` đã tạo vẫn dùng được. |
| Năng lực | 6 năng lực từ `contracts/`, đã kiểm tra, duyệt và công bố |
| Grant | 7 grant theo đúng bảng bên cung cấp / bên gọi của hợp đồng, hạn 90 ngày |
| Quản trị | `quantri.soyte` được quyền duyệt và rà soát trong Console |

Chạy lại lệnh để bổ sung cấu hình còn thiếu hoặc chỉnh lại cấu hình Hospital nếu đã lệch.

Trước khi chạy setup, cài các đơn vị từ `pack/units.json` và thêm nhân viên Hospital trong seed (hiện có `bacsi.benhvien`) vào thư mục `benh-vien-a`. Sau khi đăng ký ứng dụng, lệnh gắn Hospital (`health-hospital`) vào đơn vị triển khai `benh-vien-a` do `so-y-te-x` sở hữu. Lệnh giữ các đơn vị đã gắn và cấp vai trò `editor` cho các nhân viên này. Nếu thiếu đơn vị hoặc nhân viên chưa là thành viên, lệnh cảnh báo rồi tiếp tục các bước setup khác. Sau khi được phân công, nhân viên cần đăng nhập lại để đổi token thay mặt người dùng.

`demo:setup` cấu hình phạm vi tùy chọn `hospital-data-unit` trong Keycloak cho client backend Hospital, kể cả khi dùng `--isolated`. Tài khoản dịch vụ nhận thuộc tính `hospital_data_unit=benh-vien-a`. Khi Hospital yêu cầu phạm vi này, mapper thêm claim `junctura_unit` kiểu chuỗi vào token truy cập và phản hồi introspection. Lệnh để trống thuộc tính `junctura_unit` của tài khoản dịch vụ để token thông thường vẫn có phạm vi toàn ứng dụng.

## Nạp dữ liệu demo

Sau khi `npm run demo:setup` chạy xong, dùng `npm run demo:seed` để nạp dữ liệu y tế mẫu từ `seed/legacy/` vào hệ thống đang chạy.

```sh
npm run demo:seed -- --tenant production   # tenant phải khớp JUNCTURA_TENANT trong file env
npm run demo:seed -- --dry-run             # chỉ in kế hoạch số lượng, không gọi mạng, không cần file env
```

Lệnh đọc credential của từng ứng dụng từ `.junctura/demo/<app>.env` rồi tự lấy token bằng `client_credentials`. Mỗi thao tác ghi đi qua API thật của Tầng 1 với định danh của ứng dụng sở hữu dữ liệu.

| Ứng dụng | Bản ghi | Tệp | Quy trình |
| --- | --- | --- | --- |
| junctura-clinic | `benh-nhan`, `chuyen-tuyen` | giấy chuyển tuyến + 1 tệp thử bị cách ly (EICAR) | `junctura_chuyen_tuyen` |
| junctura-hospital | `don-thuoc`, `hospital_prescriptions_v1`, `hospital_costs_v1` | đơn thuốc, kết quả xét nghiệm | `junctura_xac_minh_don_thuoc` |
| junctura-insurance | `yeu-cau-thanh-toan` | yêu cầu thanh toán | `junctura_xac_minh_chi_phi` |

Trước khi đọc hoặc ghi ba bộ bản ghi Hospital, lệnh kiểm tra claim `junctura_unit` trong token có khớp với `JUNCTURA_UNIT` trong `junctura-hospital.env` hay không. Lệnh dùng token có phạm vi `hospital-data-unit` cho ba bộ bản ghi đó. Provider Hospital dùng cùng phạm vi để đọc chúng. Với tệp và quy trình Hospital, lệnh dùng token toàn ứng dụng. Nếu thiếu cấu hình đơn vị hoặc token sai đơn vị, lệnh dừng trước khi ghi và hướng dẫn chạy lại `demo:setup` với đúng tenant. Nếu đã nạp demo trước đó, lần chạy lại tạo dữ liệu trong đơn vị. Các bản ghi cũ vẫn nằm ở phạm vi toàn ứng dụng.

Các bản ghi dùng khóa ổn định `ma` hoặc `requestId` của Hospital. Để chạy lại mà không tạo dữ liệu trùng, lệnh tính UUID của mỗi tệp từ tenant, app và mã tài liệu, đồng thời dùng `Idempotency-Key` cố định cho mỗi lần chạy quy trình.

Hospital dùng `hospital_costs_v1` để đối chiếu các yêu cầu của Insurance theo mã hồ sơ, người bệnh và số tiền. Bộ demo có 8 yêu cầu khớp và 4 yêu cầu lệch số tiền.

App pharmacy đã có dữ liệu riêng nên lệnh bỏ qua app này. Nếu không có định nghĩa quy trình nào, lệnh báo rõ rồi bỏ qua phần quy trình. Khi hoàn tất, lệnh chỉ in bảng tổng kết theo app.

## File sinh ra (không commit)

Các file nằm trong `.junctura/demo/`. Repo đã thêm thư mục này vào `.gitignore`.

| File | Nội dung |
| --- | --- |
| `<repo-app>.env` | Thông tin kết nối riêng của từng ứng dụng gồm `JUNCTURA_URL`, `JUNCTURA_APP_ID`, client backend và secret, client web, cổng. Tệp `junctura-hospital.env` có thêm `JUNCTURA_UNIT=benh-vien-a`. |
| `accounts.env` | Mật khẩu demo dùng chung, sinh ngẫu nhiên một lần nếu không đặt `DEMO_PASSWORD` |
| `subjects.json` | Ánh xạ `subject` trong dữ liệu mẫu sang `subject` thật do Keycloak cấp |
| `app-ids/` | ID ứng dụng và ánh xạ định danh demo cho container Hospital và MyHealth, không chứa client secret |

Lệnh yêu cầu Keycloak giữ nguyên `subject` của dữ liệu mẫu. Nếu Keycloak cấp `subject` khác, lệnh sẽ báo. Khi đó, ứng dụng dùng `withSubjects(dataset, mapping)` từ `seed/generate.mjs` để nạp dữ liệu.

Chạy `npm run directory:provision` trong Core trước khi nạp demo. Sau đó, `demo:setup` liên kết từng tài khoản người bệnh giả lập với một định danh đã xác minh riêng để MyHealth đọc nhật ký truy cập của đúng người.

## Cổng và địa chỉ

| Ứng dụng | Giao diện web | Địa chỉ cung cấp năng lực |
| --- | --- | --- |
| junctura-clinic | http://localhost:5181 | `https://clinic.provider.internal:8443` |
| junctura-hospital | http://localhost:5182 | `https://hospital.provider.internal:8443` |
| junctura-myhealth | http://localhost:5183 | |
| junctura-pharmacy | http://localhost:5184 | |
| junctura-insurance | http://localhost:5185 | |

## Chạy trên tên miền thật

Khi các web app chạy trên subdomain riêng (ví dụ `*.junctura.studio`), thêm `--domain`:

```sh
npm run demo:setup -- --tenant production --domain junctura.studio
```

- Lệnh thêm origin `https://<app>.<domain>` cho từng web client `health-<app>-web` (`clinic`, `hospital`, `myhealth`, `pharmacy`, `insurance`). Cổng Junctura Health cũ dùng origin `https://health.<domain>` trên client `health-portal-web`. Lệnh cấp cho mỗi tài khoản nhân viên quyền `audit.read` trên client này để bản portal cũ liệt kê được hồ sơ liên thông.
- Với client đã có, lệnh cập nhật tại chỗ qua Keycloak Admin API. Lệnh chỉ bổ sung redirect URI, web origin và post-logout URI còn thiếu, giữ nguyên các mục đã có. Khi dev vẫn dùng được origin `localhost`. Chạy lại lệnh không làm thay đổi cấu hình.
- `--domain` chỉ nhận tên host (`junctura.studio`), không nhận `https://` hay dấu `/`.
- Để đăng nhập trên subdomain, đặt `PUBLIC_URL=https://<domain>` trong `.env` của Junctura DX-OS để Junctura công bố issuer bằng URL công khai. Nếu không đặt, trang đăng nhập Keycloak sẽ trỏ về `127.0.0.1`.

## Cho Junctura gọi được ứng dụng cung cấp

Khi setup xong, lệnh in ra các bước dưới đây. Thực hiện các bước này trong thư mục `junctura-dxos`:

```sh
npm run provider:pki -- clinic hospital
# thêm vào .env:
#   C4A_ENABLED=true
#   C4A_INTERNAL_PROVIDER_ORIGINS=["https://clinic.provider.internal:8443","https://hospital.provider.internal:8443"]
docker compose -f compose.yaml -f compose.providers.yaml up -d core
```

## Tenant thứ hai (không đụng tenant chính)

Server production đang chạy tenant `production` (đã chạy `npm run demo:setup -- --tenant production` và `npm run demo:seed`). Để nạp cùng kịch bản y tế vào tenant thứ hai cho khách xem Console, dùng `--isolated`. Tùy chọn này yêu cầu truyền thêm `--tenant`:

```sh
npm run demo:setup -- --tenant demo --isolated --domain junctura.studio
npm run demo:seed -- --tenant demo --isolated
```

Với `--isolated`, lệnh dùng không gian tên riêng cho tenant thứ hai để giữ nguyên tenant chính.

| Thứ | Mặc định (tenant chính) | `--isolated --tenant demo` |
| --- | --- | --- |
| Thư mục thông tin | `.junctura/demo/` | `.junctura/demo/demo/` (mode 0700) |
| Tài khoản người | `bacsi.benhvien` | `demo.bacsi.benhvien` (email tương ứng) |
| Mã Keycloak user | Giữ subject của dữ liệu mẫu | Keycloak tự cấp. File `subjects.json` trong thư mục tenant ghi ánh xạ từ subject mẫu sang subject thật để `withSubjects()` dùng khi nạp dữ liệu. |
| Client backend | `health-clinic`, `health-portal-backend` | `health-clinic-demo`, `health-portal-backend-demo` |
| Host cung cấp năng lực | `clinic.provider.internal` | `clinic-demo.provider.internal` |

- Các tenant dùng chung client web PKCE (`health-<tên>-web`, `health-portal-web`). Hệ thống lấy tenant từ user đăng nhập nên không cần tạo thêm client. Khi chạy với `--domain`, lệnh chỉ thêm origin và giữ các origin đã có.
- Host cung cấp năng lực mang tên tenant. Origin định danh một phiên bản ứng dụng đang chạy, nên nếu hai tenant dùng cùng host thì hệ thống không phân biệt được app nào đang gọi.
- Lệnh ghi principal quản trị và nhân viên theo đúng tenant.
- Để kiểm tra tenant của thư mục đích, lệnh chỉ đọc khóa `JUNCTURA_TENANT` trong file `<app>.env`. Nếu file thuộc tenant khác, lệnh dừng trước khi ghi vào Keycloak hoặc DB và gợi ý dùng `--isolated`.

## Lưu ý

- Chỉ chạy bộ demo ở môi trường local hoặc demo. Không dùng tài khoản và mật khẩu demo trên hệ thống thật.
- Dữ liệu y tế chỉ nằm ở tầng này (`seed/` và `demo/`). `junctura-dxos` (Tầng 1) đã bỏ lệnh seed y tế riêng, nên Console chỉ hiện bộ ứng dụng do `npm run demo:setup` đăng ký.
