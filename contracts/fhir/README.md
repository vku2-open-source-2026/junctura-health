<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# @junctura/health-fhir

Gói dùng chung để dựng, đọc và kiểm tra các resource FHIR R4 4.0.1 trong hợp đồng Y tế. Gói dùng Node 24 và chạy ngoại tuyến với các profile đã sinh.

```js
import { buildPatient, buildBundle, readBundle, validateResource } from "@junctura/health-fhir";

const patient = buildPatient({ id: "P0001" }, "allergy-list");
const bundle = buildBundle([patient], "allergy-list");
const issues = validateResource("bundle.allergy-list", bundle);
const copy = readBundle(bundle, "allergy-list");
```

- Các cặp `build…` và `read…` nhận tên năng lực để chọn profile. Hàm dựng nhận các trường FHIR, tự đặt `resourceType` và trả về một bản sao đã kiểm tra. Hàm đọc trả về bản sao của resource đã kiểm tra. Cả hai báo lỗi nếu dữ liệu lệch profile.
- `getProfile(name)` trả về bản sao JSON Schema. `validateResource(name, resource)` trả danh sách lỗi gồm `path` và `message`. Truyền `{ catalog }` vào đối số thứ ba để dùng danh mục con đọc từ JSON theo dạng `{ systems: { [systemUrl]: { [code]: label } } }`.
- `validateOfficial(resource, officialSchema)` nhận lược đồ JSON R4 đã đọc từ tệp và kiểm cấu trúc theo lược đồ đó. Kiểm profile rút gọn và danh mục qua `validateResource`. Các invariant FHIRPath và việc phân giải tham chiếu nằm ngoài phạm vi kiểm JSON Schema.

Thuốc, dị ứng, chẩn đoán và lý do yêu cầu dùng `CodeableConcept.text`. Các trường như trạng thái lâm sàng và phân loại lượt khám vẫn dùng [mã HL7](../../schemas/fhir/SOURCE.md#thuốc-chẩn-đoán-và-mã-hl7).

Pharmacy truyền các bản ghi `{ id, name, group }` của registry vào `getDrugGroup(name, drugs)` hoặc `matchesDrugAllergy(name, allergy, drugs)`. Hàm tra nhóm trả về `undefined` khi chưa có tên thuốc trong danh mục. Hàm so dị ứng nhận tên nhóm hoặc tên thuốc từ `AllergyIntolerance.code.text` và so tên không phân biệt chữ hoa, chữ thường hay dấu. Ca demo Amoxicillin khớp dị ứng Penicillin. [Danh mục nhóm thuốc demo](../../schemas/registry/data/drugs.json)

Các hàm này cũng có trong `@junctura/health-contracts/fhir`.
