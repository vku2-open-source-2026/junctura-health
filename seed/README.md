<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Dữ liệu mẫu Junctura Health

`data/` chứa các resource FHIR R4 giả lập theo profile rút gọn của `@junctura/health-fhir`. Bộ sinh dùng seed và mốc ngày cố định, giữ ID của các hồ sơ đã xuất hiện trong ví dụ hợp đồng và tạo ID ổn định cho các resource còn lại. Mọi tham chiếu trong seed trỏ đến resource có trong cùng thư mục.

| Tệp | Nội dung |
| --- | --- |
| `data/organizations.json` | Trạm Y tế, Bệnh viện A và Bệnh viện B từ danh mục đơn vị của gói |
| `data/an.json` | An được chuyển tuyến từ trạm tới A. Dị ứng penicillin khớp nhóm thuốc của Amoxicillin trong đơn nháp dùng để minh họa cảnh báo. |
| `data/binh.json` | Bình được chuyển tuyến từ trạm tới A rồi chuyển viện tới B vì quá tải. Lượt khám ở A kết thúc với `other-hcf`. Phiếu chuyển viện tham chiếu phiếu ban đầu bằng `basedOn`. |

```sh
npm run seed:generate
npm run seed:check
npm run check:fhir
```

`seed:check` so sánh từng byte với đầu ra tái sinh. `check:fhir` kiểm profile, mã HL7 và tham chiếu của seed. Thuốc và chẩn đoán FHIR dùng `text`. [Tài liệu nguồn FHIR](../schemas/fhir/SOURCE.md)

## Dữ liệu cho các lệnh demo hiện tại

`data/` chứa bốn tệp theo định dạng các app hiện tại đọc, gồm `accounts.json`; `fhir/` chứa các resource FHIR mẫu. `clinic.json` và `hospital.json` lưu dữ liệu 50 người bệnh giả lập, phiếu chuyển tuyến, đơn thuốc và hồ sơ chi phí. `insurance.json` lưu yêu cầu thanh toán. `data/accounts.json` lưu tài khoản tổng hợp. Mỗi người bệnh có `subject` cố định để ánh xạ tài khoản. Mật khẩu demo được cung cấp khi dựng môi trường.

`npm run seed:generate` và `npm run seed:check` cũng xử lý các tệp trong `data/` và `fhir/`. `rebase(dataset, "YYYY-MM-DD")` dịch ngày trong các tập trong `data/` theo cùng khoảng cách tính từ mốc `2026-11-01`. `views.mjs` giữ các ánh xạ bản ghi mà các app hiện tại dùng. Xem cách nạp tại [hướng dẫn demo](../demo/README.md).
