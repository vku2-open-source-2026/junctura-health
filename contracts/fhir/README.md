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

Danh mục `demo-codes.json` chỉ chứa một số mã mẫu cùng tên thông dụng do nhóm tự viết. Nguồn đối chiếu gồm [ATC/DDD Index 2026](https://atcddd.fhi.no/atc_ddd_index_and_guidelines/atc_ddd_index/), [ICD-10 WHO 2019](https://icd.who.int/browse10/2019/en/) và [HL7 Terminology cho FHIR R4](https://terminology.hl7.org/4.0.0/). Danh mục cho triển khai thực tế cần rà soát điều khoản của WHO và WHO Collaborating Centre trước khi mở rộng.

`getDemoCatalog()` returns the shared demo catalog with ATC drug rows in `drugs`, ATC prefixes in `allergyGroups`, and code labels grouped by system in `systems`. The registry uses those same rows and labels. See the [catalog sources and terms](../../schemas/fhir/SOURCE.md).
