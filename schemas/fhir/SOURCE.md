<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Nguồn lược đồ FHIR R4

Lược đồ trong `generated/` và bản đóng gói `contracts/fhir/profiles.json` được sinh từ [JSON Schema FHIR R4 4.0.1](https://hl7.org/fhir/R4/fhir.schema.json) do HL7 International công bố theo [CC0 1.0](https://hl7.org/fhir/R4/license.html). FHIR® là nhãn hiệu của HL7. Các tệp chọn trường và mã nguồn của Junctura dùng Apache-2.0.

Lược đồ JSON gốc bỏ qua một số ràng buộc của các primitive và trường lựa chọn. Bộ sinh lấy các ràng buộc bắt buộc còn thiếu từ định nghĩa R4 của [Bundle](https://hl7.org/fhir/R4/bundle.html), [Encounter](https://hl7.org/fhir/R4/encounter.html), [Annotation](https://hl7.org/fhir/R4/datatypes.html#Annotation), [ServiceRequest](https://hl7.org/fhir/R4/servicerequest.html), [MedicationRequest](https://hl7.org/fhir/R4/medicationrequest.html) và [MedicationDispense](https://hl7.org/fhir/R4/medicationdispense.html). Hai resource thuốc dùng nhánh `medicationCodeableConcept` của `medication[x]`.

Mỗi tệp trong `selection/` liệt kê các đường dẫn FHIR được phép. Các profile Bundle giới hạn loại và số resource trong `entry`. Hồ sơ xác minh đơn chỉ dùng năm trong `Patient.birthDate` và họ tên trong `Patient.name.text`. Đầu ra được sắp xếp khoá và bỏ ngày giờ sinh để tái tạo được từng byte.

Chạy từ thư mục gốc repo với bản lược đồ chính thức đã có sẵn trên máy.

```sh
node scripts/fhir/generate-schemas.mjs /path/to/fhir.schema.json
npm run check:fhir -- /path/to/fhir.schema.json
```

Có thể đặt `FHIR_R4_SCHEMA=/path/to/fhir.schema.json` cho cả `npm run check` và `npm test`. Chỉ dùng `node scripts/fhir/generate-schemas.mjs --download` khi muốn tải nguồn từ HL7 vào thư mục tạm.

## Thuốc, chẩn đoán và mã HL7

Dự án không dùng mã WHO (ATC, ICD-10) để tránh các hạn chế cấp phép khi sửa đổi và phân phối. Các profile nhận tên thuốc, chất gây dị ứng, chẩn đoán và lý do yêu cầu qua `CodeableConcept.text`. Nhóm thuốc demo do Junctura tự viết và lưu trong [registry](../registry/data/drugs.json).

Các trường trạng thái lâm sàng, phân loại lượt khám, hình thức kết thúc lượt khám và loại tổ chức tiếp tục dùng mã được chọn từ bộ thuật ngữ HL7. [HL7 Terminology](https://terminology.hl7.org/4.0.0/)
