<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Môi trường demo

`npm run demo:setup` chuẩn bị một hệ thống Junctura DX-OS đang chạy cho kịch bản Junctura Health. Mọi thao tác đi qua Gateway thật, giữ nguyên tắc tách vai của Junctura: người đề xuất và người duyệt là hai tài khoản khác nhau.

## Chuẩn bị

1. Clone `junctura-dxos` **cạnh** repo này (hoặc đặt `JUNCTURA_DXOS_DIR` trong `.env`), rồi trong thư mục đó:

   ```sh
   npm run setup
   npm run local:up
   ```

2. Trong repo này:

   ```sh
   npm run demo:setup
   npm run demo:seed
   ```

Cả hai lệnh mặc định dùng tenant `production`. Nếu dùng `--tenant`, truyền cùng giá trị cho cả hai lệnh.

Cần Docker đang chạy vì lệnh dùng công cụ vận hành của Junctura DX-OS (`scripts/lib/demo-stack.mjs`) từ thư mục bên cạnh; không có mã nào được chép sang repo này.

## Lệnh tạo ra gì

| Thành phần | Chi tiết |
| --- | --- |
| Tài khoản | 55 tài khoản từ `seed/data/accounts.json` (5 nhân viên, 50 người bệnh), cùng một mật khẩu demo |
| Ứng dụng | 5 ứng dụng (`health-clinic`, `health-hospital`, `health-myhealth`, `health-pharmacy`, `health-insurance`), mỗi ứng dụng có client backend và client web (PKCE) `health-<tên>-web` |
| Cổng cũ (backend) | `junctura-health-portal` với client backend `health-portal-backend` (bản cũ đã ngừng, thay bằng Junctura Workspace; vẫn đăng ký để chạy thử portal lịch sử, lưu bảng tin, ghi chú, tệp qua `/v2/data` và `/v2/objects`); dùng lại client web `health-portal-web`, không tạo client web mới, không công bố năng lực, không grant |
| Năng lực | 6 năng lực từ `contracts/`, đã kiểm tra, duyệt và công bố |
| Grant | 7 grant theo đúng bảng bên cung cấp / bên gọi của hợp đồng, hạn 90 ngày |
| Quản trị | `quantri.soyte` được quyền duyệt và rà soát trong Console |

Có thể chạy lại để bổ sung cấu hình còn thiếu hoặc cập nhật cấu hình Hospital đã lệch.

Sau khi đăng ký ứng dụng, lệnh gắn Hospital (`health-hospital`) vào đơn vị triển khai `benh-vien-x` với chủ sở hữu `so-y-te-x`, giữ các đơn vị đã gắn và cấp vai trò `editor` cho nhân viên Hospital trong seed. Cài hai đơn vị từ `pack/units.json` và thêm các nhân viên này (hiện có `bacsi.benhvien`) vào thư mục `benh-vien-x` trước. Nếu thiếu đơn vị hoặc tư cách thành viên, lệnh cảnh báo và tiếp tục các bước setup khác. Sau khi được phân công, nhân viên cần đăng nhập lại để đổi token thay mặt người dùng.

`demo:setup` cấu hình phạm vi tùy chọn `hospital-data-unit` trong Keycloak cho client backend Hospital, kể cả khi dùng `--isolated`. Tài khoản dịch vụ nhận thuộc tính `hospital_data_unit=benh-vien-x`. Khi Hospital yêu cầu phạm vi này, mapper đưa claim chuỗi `junctura_unit` vào token truy cập và phản hồi introspection. Thuộc tính `junctura_unit` của tài khoản dịch vụ để trống để token thông thường tiếp tục dùng phạm vi toàn ứng dụng.

## Nạp dữ liệu demo

`npm run demo:seed` nạp dữ liệu y tế mẫu (từ `seed/data/`) vào hệ thống đang chạy, sau khi `npm run demo:setup` đã xong:

```sh
npm run demo:seed -- --tenant production   # tenant phải khớp JUNCTURA_TENANT trong file env
npm run demo:seed -- --dry-run             # chỉ in kế hoạch số lượng, không gọi mạng, không cần file env
```

Lệnh đọc credential riêng của từng ứng dụng trong `.junctura/demo/<app>.env`, tự lấy token bằng `client_credentials` và ghi mọi thứ qua API thật của Tầng 1 bằng đúng định danh của app sở hữu:

| Ứng dụng | Bản ghi | Tệp | Quy trình |
| --- | --- | --- | --- |
| junctura-clinic | `benh-nhan`, `chuyen-tuyen` | giấy chuyển tuyến + 1 tệp thử bị cách ly (EICAR) | `junctura_chuyen_tuyen` |
| junctura-hospital | `don-thuoc`, `hospital_prescriptions_v1`, `hospital_costs_v1` | đơn thuốc, kết quả xét nghiệm | `junctura_xac_minh_don_thuoc` |
| junctura-insurance | `yeu-cau-thanh-toan` | yêu cầu thanh toán | `junctura_xac_minh_chi_phi` |

Lệnh đọc và ghi ba bộ bản ghi Hospital bằng token có phạm vi `hospital-data-unit`, sau khi kiểm tra `junctura_unit` khớp `JUNCTURA_UNIT` trong `junctura-hospital.env`. Provider Hospital dùng cùng phạm vi để đọc các bản ghi này. Tệp và quy trình Hospital dùng token toàn ứng dụng. Nếu thiếu cấu hình đơn vị hoặc token sai đơn vị, lệnh dừng trước khi ghi và hướng dẫn chạy lại `demo:setup` với đúng tenant. Với demo đã nạp từ trước, lần chạy lại tạo dữ liệu trong đơn vị. Các bản ghi cũ ở phạm vi toàn ứng dụng vẫn thuộc phạm vi cũ.

Các bản ghi dùng khóa ổn định `ma` hoặc `requestId` của Hospital. Mỗi tệp có UUID suy ra từ (tenant, app, mã tài liệu) và mỗi lần chạy quy trình có `Idempotency-Key` cố định để chạy lại không tạo trùng. Hospital dùng `hospital_costs_v1` để đối chiếu với yêu cầu Insurance theo mã hồ sơ, người bệnh và số tiền. Bộ demo có 8 yêu cầu khớp và 4 yêu cầu lệch số tiền. Không đụng app pharmacy (đã có dữ liệu riêng). Không có định nghĩa quy trình nào thì lệnh báo rõ và bỏ qua phần quy trình. Cuối lệnh chỉ in bảng tổng kết theo app.

## File sinh ra (không commit)

Tất cả nằm trong `.junctura/demo/`, đã được `.gitignore`:

| File | Nội dung |
| --- | --- |
| `<repo-app>.env` | Thông tin kết nối riêng của từng ứng dụng gồm `JUNCTURA_URL`, `JUNCTURA_APP_ID`, client backend và secret, client web, cổng. Tệp `junctura-hospital.env` có thêm `JUNCTURA_UNIT=benh-vien-x`. |
| `accounts.env` | Mật khẩu demo dùng chung, sinh ngẫu nhiên một lần nếu không đặt `DEMO_PASSWORD` |
| `subjects.json` | Ánh xạ `subject` trong dữ liệu mẫu sang `subject` thật do Keycloak cấp |
| `app-ids/` | ID ứng dụng và ánh xạ định danh demo cho container Hospital và MyHealth, không chứa client secret |

Lệnh yêu cầu Keycloak giữ đúng `subject` của dữ liệu mẫu. Nếu Keycloak cấp `subject` khác, lệnh sẽ báo, và ứng dụng nạp dữ liệu bằng `withSubjects(dataset, mapping)` từ `seed/generate.mjs`.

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

- Mỗi web client `health-<app>-web` nhận thêm origin `https://<app>.<domain>` (`clinic`, `hospital`, `myhealth`, `pharmacy`, `insurance`). Client `health-portal-web` của Cổng Junctura Health cũ nhận origin `https://health.<domain>`; mỗi tài khoản nhân viên được một quyền `audit.read` trên client này để bản portal lịch sử liệt kê được hồ sơ liên thông.
- Client đã có được **cập nhật tại chỗ** qua Keycloak Admin API: chỉ thêm redirect URI, web origin và post-logout URI còn thiếu, không xoá cái nào (origin `localhost` vẫn dùng được khi dev). Chạy lại lần nữa không đổi gì.
- `--domain` chỉ nhận tên host (`junctura.studio`), không nhận `https://` hay dấu `/`.
- Đăng nhập trên subdomain cần Junctura công bố issuer bằng URL công khai (`PUBLIC_URL=https://<domain>` trong `.env` của Junctura DX-OS), nếu không trang đăng nhập Keycloak sẽ trỏ về `127.0.0.1`.

## Cho Junctura gọi được ứng dụng cung cấp

Sau khi chạy xong, lệnh in ra các bước này (thực hiện trong thư mục `junctura-dxos`):

```sh
npm run provider:pki -- clinic hospital
# thêm vào .env:
#   C4A_ENABLED=true
#   C4A_INTERNAL_PROVIDER_ORIGINS=["https://clinic.provider.internal:8443","https://hospital.provider.internal:8443"]
docker compose -f compose.yaml -f compose.providers.yaml up -d core
```

## Tenant thứ hai (không đụng tenant chính)

Server production đang chạy tenant `production` (`npm run demo:setup -- --tenant production` + `npm run demo:seed`). Để nạp cùng kịch bản y tế vào tenant thứ hai cho khách xem Console, dùng `--isolated` (bắt buộc kèm `--tenant`):

```sh
npm run demo:setup -- --tenant demo --isolated --domain junctura.studio
npm run demo:seed -- --tenant demo --isolated
```

Với `--isolated`, mọi thứ của tenant thứ hai nằm trong không gian tên riêng nên tenant chính không bị đụng tới:

| Thứ | Mặc định (tenant chính) | `--isolated --tenant demo` |
| --- | --- | --- |
| Thư mục thông tin | `.junctura/demo/` | `.junctura/demo/demo/` (mode 0700) |
| Tài khoản người | `bacsi.benhvien` | `demo.bacsi.benhvien` (email tương ứng) |
| Mã Keycloak user | giữ subject của dữ liệu mẫu | Keycloak tự cấp; `subjects.json` trong thư mục tenant ghi ánh xạ subject mẫu → subject thật để `withSubjects()` dùng khi nạp dữ liệu |
| Client backend | `health-clinic`, `health-portal-backend` | `health-clinic-demo`, `health-portal-backend-demo` |
| Host cung cấp năng lực | `clinic.provider.internal` | `clinic-demo.provider.internal` |

- Client web PKCE (`health-<tên>-web`, `health-portal-web`) **dùng chung giữa các tenant**: tenant lấy từ user đăng nhập nên client không cần nhân bản; chạy với `--domain` chỉ hợp nhất (thêm) origin, không xoá origin nào.
- Host cung cấp năng lực mang tên tenant vì origin định danh một phiên bản ứng dụng đang chạy: cùng một host trong hai tenant sẽ không phân biệt được app nào đang gọi.
- Principal quản trị/nhân viên được ghi đúng theo tenant đó.
- Rào chắn: nếu thư mục đích đã có `<app>.env` của tenant khác, lệnh dừng ngay từ đầu (trước mọi thao tác ghi lên Keycloak/DB) và gợi ý `--isolated`; chỉ đọc khoá `JUNCTURA_TENANT` trong file.

## Lưu ý

- Chỉ dùng cho môi trường local/demo. Tài khoản và mật khẩu demo không được dùng cho hệ thống thật.
- Dữ liệu y tế chỉ nằm ở tầng này (`seed/` và `demo/`); `junctura-dxos` (Tầng 1) không còn lệnh seed y tế riêng, nên Console chỉ hiện bộ ứng dụng do `npm run demo:setup` đăng ký.
