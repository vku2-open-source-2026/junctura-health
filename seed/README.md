<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Dữ liệu mẫu giả lập

Toàn bộ dữ liệu ở đây là **giả lập**, do bộ sinh của dự án (`generate.mjs`) tạo ra từ bộ từ vựng nhóm tự viết (`catalog/`). Danh mục [chẩn đoán mẫu](catalog/diagnoses.json) dùng mã `DEMO-` và nhãn tiếng Việt do nhóm soạn theo Apache-2.0. Clinic đọc cùng danh mục qua `JUNCTURA_HEALTH_DIR`. Mã vắc xin theo CVX. Nguồn thuật toán sinh số giả ngẫu nhiên được ghi trong [THIRD-PARTY.md](../THIRD-PARTY.md).

```sh
npm run seed:generate   # ghi lại seed/data/*.json
npm run seed:check      # báo lỗi nếu dữ liệu đã commit không khớp bộ sinh
```

Bộ sinh hiện vẫn xuất mã hồ sơ Insurance theo định dạng cũ. Giữ hai tệp `data/hospital.json` và `data/insurance.json` đã commit khi chạy demo claim-verify.

Cùng seed (`junctura-health/v1`) luôn ra các file giống hệt nhau từng byte.

## Các file

| File | Ứng dụng dùng | Nội dung |
| --- | --- | --- |
| `data/clinic.json` | junctura-clinic | 50 người bệnh: dị ứng, bệnh mạn, thuốc đang dùng, lượt khám, tiêm chủng; phiếu chuyển tuyến |
| `data/hospital.json` | junctura-hospital | Đơn thuốc và hồ sơ chi phí điều trị |
| `data/insurance.json` | junctura-insurance | Yêu cầu thanh toán bảo hiểm nhận được (có vài yêu cầu không khớp bệnh viện) |
| `data/accounts.json` | Junctura (Keycloak) | Tài khoản demo: nhân viên các cơ sở và mỗi người bệnh một tài khoản |

Mỗi người bệnh có `subject` cố định. Tài khoản Keycloak được tạo với đúng `subject` đó, nên `context.dataSubject` khi gọi năng lực trỏ thẳng tới hồ sơ người bệnh. **Không lưu mật khẩu**: khi dựng hệ thống demo, mật khẩu lấy từ `.env`.

## Nạp vào hệ thống demo

```sh
npm run demo:setup -- --tenant production
npm run demo:seed
```

`demo:setup` đăng ký ứng dụng, công bố năng lực và cấp grant. `demo:seed` nạp dữ liệu vào đúng app sở hữu, gồm bản ghi `benh-nhan`, `chuyen-tuyen`, `don-thuoc`, `hospital_costs_v1`, `yeu-cau-thanh-toan`, tài liệu và hồ sơ quy trình. Chạy lại không tạo trùng. Xem chi tiết ở `demo/README.md`.

## Hai người bệnh trong kịch bản demo

| Tài khoản | Người bệnh | Dùng trong cảnh |
| --- | --- | --- |
| `benhnhan.an` | Nguyễn Văn An, 1968, dị ứng Penicillin nặng, tăng huyết áp, đái tháo đường; chuyển tuyến `CT-2026-000123`, đơn nguồn `DT-2026-004521` (Hospital cấp mã mới khi seed, xem dòng "Mã đơn demo" trong output seed), hồ sơ `HS-0L5HE99LTOGN3XSFROHPJ5E9J` | Đồng thuận, chuyển tuyến, tóm tắt trước khám, cảnh báo dị ứng khi kê Amoxicillin, nhà thuốc, bảo hiểm, thu hồi đồng thuận |
| `benhnhan.binh` | Trần Thị Bình, 1975, dị ứng Aspirin, hen phế quản; chưa đồng thuận | Bị chặn khi không có đồng thuận, rồi truy cập cấp cứu |

Dữ liệu của An khớp với `contracts/examples/`.

## Ngày tháng

Mọi ngày được tính quanh ngày tham chiếu `2026-11-01`. Khi nạp vào hệ thống demo, gọi `rebase(dataset, "YYYY-MM-DD")` để dời tất cả các ngày đi cùng một khoảng, nhờ đó đơn thuốc vẫn còn hạn và lượt khám vẫn là "gần đây".

## Ánh xạ sang hợp đồng

`views.mjs` là cách tham chiếu chuyển bản ghi thành output của từng hợp đồng (`preVisitSummary`, `allergyList`, ...). Kết quả `null`/`undefined` nghĩa là không có bản ghi của đúng người bệnh đó; bên cung cấp phải từ chối, không trả dữ liệu của người khác.
