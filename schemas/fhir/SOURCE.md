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

## Mã dùng trong demo

[`catalog/demo-codes.source.json`](catalog/demo-codes.source.json) lưu các mã tham chiếu đã chọn và nhãn do nhóm tự viết. Bộ sinh dùng phiên bản và mốc ngày cố định trong tệp nguồn để tạo [danh mục chung](../../contracts/fhir/demo-codes.json) cho registry và `@junctura/health-fhir`. Tệp nguồn chỉ ghi các mã cần cho demo cùng nhãn nội bộ. Quyền phân phối các mã tham chiếu trong danh mục con vẫn cần được xác nhận.

| Hệ mã | Nguồn đối chiếu | Điều khoản đã đọc |
| --- | --- | --- |
| ATC | WHO Collaborating Centre for Drug Statistics Methodology, ATC/DDD Index 2026, cập nhật 20/01/2026. [Penicillin và Amoxicillin](https://atcddd.fhi.no/atc_ddd_index/?code=J01CA04&lang=en), [Aspirin](https://atcddd.fhi.no/atc_ddd_index/?code=N02BA01&showdescription=no), [Salbutamol dạng hít](https://atcddd.fhi.no/atc_ddd_index/?code=R03AC02&showdescription=no). | Trung tâm yêu cầu dẫn nguồn khi sử dụng toàn bộ hoặc một phần tài liệu, cấm sao chép và phân phối cho mục đích thương mại, và cấm sửa tài liệu. [Copyright/Disclaimer](https://atcddd.fhi.no/copyright_disclaimer/) |
| ICD-10 | World Health Organization, phiên bản thứ sáu năm 2019. [Trình duyệt ICD-10](https://icd.who.int/browse10/2019/en), [R07.4](https://icd.who.int/browse10/2019/en/GetConcept?ConceptId=R07), [J45.9](https://icd.who.int/browse10/2019/en/GetConcept?ConceptId=J45), [J06.9](https://icd.who.int/browse10/2019/en/GetConcept?ConceptId=J03). | Bản tài liệu 2019 ghi CC BY-ND 3.0 IGO, yêu cầu dẫn nguồn khi phân phối và yêu cầu xin phép khi chuyển thể. [Thông báo bản quyền, trang ii](https://icd.who.int/browse10/Content/statichtml/ICD10Volume2_en_2019.pdf#page=2) |

Các mã hỗ trợ còn lại thuộc những hệ mã HL7 có URI trong tệp nguồn. `J01C` là tiền tố dị ứng penicillin của ca demo và khớp mã thuốc `J01CA04` của Amoxicillin.

```sh
node scripts/fhir/build-catalogs.mjs
node scripts/fhir/build-catalogs.mjs --check
```
