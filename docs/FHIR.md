<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# FHIR R4 trong Junctura Health

FHIR R4 quy định các **mẫu đơn** để những cơ sở khác nhau đọc cùng một dữ liệu theo cùng một cách. Mỗi loại mẫu đơn là một *resource*. Junctura Health dùng **FHIR R4 với tập resource và trường chọn lọc** cho chuyển tuyến, chuyển viện, chia sẻ dị ứng, xác minh đơn và báo phát thuốc. Insurance, MyHealth, `claim-verify`, `health-record-view`, `pre-visit-summary` và các chức năng vắc xin chưa dùng FHIR. MyHealth vẫn là nơi người bệnh quản lý đồng thuận.

| Resource | Mẫu đơn và các trường tiêu biểu |
| --- | --- |
| `Patient` | Thông tin đối chiếu người bệnh. Khi xác minh đơn chỉ gửi họ tên (`name.text`) và năm sinh (`birthDate`). |
| `Organization` | Cơ sở y tế có `id`, `name` và `type`. |
| `Encounter` | Lượt khám có `status`, `class`, `period` và `serviceProvider`. Khi chuyển viện, `hospitalization.dischargeDisposition` ghi `other-hcf`. |
| `Condition` | Chẩn đoán ở `code.text`, có thể kèm `clinicalStatus`. |
| `AllergyIntolerance` | Dị ứng gắn với `patient`, chất gây dị ứng ở `code.text` và biểu hiện ở `reaction`. |
| `ServiceRequest` | Phiếu chuyển có nơi gửi (`requester`), nơi nhận (`performer`) và lý do (`reasonCode.text`). Phiếu chuyển viện mới trỏ về phiếu trước bằng `basedOn`. |
| `MedicationRequest` | Đơn thuốc gồm người bệnh, trạng thái, thuốc ở `medicationCodeableConcept.text`, có thể kèm hướng dẫn và thời hạn. QR mang ID đơn và ID bệnh viện kê. |
| `MedicationDispense` | Lần phát thuốc có tham chiếu đơn (`authorizingPrescription`), nhà thuốc (`performer`), số lượng và thời điểm giao. Lý do phát thuốc khi có cảnh báo dị ứng nằm trong `note`. |
| `Bundle` | Tập resource trong `entry`, chẳng hạn phiếu chuyển, lượt khám, chẩn đoán và thông tin đối chiếu người bệnh. Mỗi năng lực quy định loại và số lượng resource cần gửi. |

## Thêm hoặc bớt trường

1. Mở tệp tương ứng trong [danh sách chọn trường](../schemas/fhir/selection/), ví dụ `patient.allergy-list.json`, và thêm hoặc bỏ một đường dẫn FHIR. Chỉ giữ trường cần cho mục đích chia sẻ. Trường bắt buộc của FHIR phải có mặt.
2. Dùng lược đồ chính thức FHIR R4 4.0.1 để sinh lại lược đồ rút gọn và bản đóng gói trong `contracts/fhir/`. Bộ sinh kiểm đường dẫn, giữ kiểu và ràng buộc của chuẩn, rồi đóng các đối tượng bằng `additionalProperties: false`. Chỉnh tệp chọn trường để thay đổi đầu ra của bộ sinh.
3. Cập nhật ví dụ, dữ liệu mẫu và chỗ tạo hoặc đọc resource bị ảnh hưởng. Chạy `check:fhir` với đường dẫn lược đồ gốc để kiểm khả năng tái tạo lược đồ và đối chiếu ví dụ, dữ liệu mẫu với cả hai lược đồ.

```sh
node scripts/fhir/generate-schemas.mjs /đường/dẫn/fhir.schema.json
FHIR_R4_SCHEMA=/đường/dẫn/fhir.schema.json npm run check:fhir
```

## Cách ép dữ liệu theo lược đồ

1. **Khi ghi bản ghi.** Ứng dụng kiểm resource trước khi gửi vào kho bản ghi. Lược đồ collection ở Tầng 1 chặn dữ liệu sai theo các ràng buộc mà kho hỗ trợ. Khả năng chặn trường ngoài danh sách ở chính kho cần được kiểm trên hệ thống đang chạy.
2. **Khi chia sẻ.** Lõi dùng lược đồ do `buildManifest` chiếu để kiểm cấu trúc, gồm kiểu dữ liệu, trường bắt buộc và trường ngoài danh sách. Với `Bundle.entry.resource`, lược đồ manifest chứa hợp các trường của mọi loại resource được phép và chỉ bắt buộc các trường chung. Ứng dụng dùng lược đồ FHIR đầy đủ từ `getContract` để kiểm từng loại resource, số lượng trong Bundle và mã HL7. Báo phát thuốc kiểm `MedicationDispense` ở đầu vào.
3. **Khi kiểm mã.** `check:fhir` kiểm ví dụ hợp đồng, resource mẫu và hệ mã HL7 đã chọn. Khi có `FHIR_R4_SCHEMA`, lệnh còn đối chiếu đường dẫn, lược đồ sinh và dữ liệu FHIR với lược đồ R4 chính thức.

## Nguồn và giấy phép dữ liệu

HL7 công bố lược đồ FHIR R4 4.0.1 theo CC0 1.0. FHIR là nhãn hiệu của HL7. Dự án bỏ ATC và ICD-10 của WHO vì các danh mục này có bản quyền và việc sao chép, sửa đổi, phân phối phụ thuộc điều khoản cấp phép. Thuốc, chất gây dị ứng và chẩn đoán dùng trường `text`. Danh mục thuốc của Junctura (registry) quản lý nhóm thuốc tự biên soạn để so khớp dị ứng. Các mã HL7 đã chọn vẫn dùng cho những trường như phân loại lượt khám và trạng thái lâm sàng. Xem [nguồn và giấy phép dữ liệu](NGUON-VA-GIAY-PHEP.md).
