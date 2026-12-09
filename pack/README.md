<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Gói Y tế cho Junctura Workspace

Thư mục này là gói ngành thật của **Junctura Health — gói Y tế ở Tầng 3**, cài vào **Junctura Workspace (Tầng 2)**, theo [đặc tả gói v1 của Junctura Workspace](https://github.com/vku2-open-source-2026/junctura-workspace/blob/main/docs/PACK_FORMAT.md): `pack.json` (kê khai nhóm, loại đơn vị, loại hồ sơ, quy trình, cách mở hồ sơ và bước xử lý), `units.json` (đơn vị mẫu) và `workflows/*.bpmn20.xml` (một quy trình một tệp, có luồng nối đầy đủ từ start đến end). Workspace đọc gói qua bộ đọc gói (`readPack`) và cài qua `pack:install`; nhóm vai trò trong gói trở thành nhóm Keycloak ở Directory.

Các đơn vị mẫu đều là **tổng hợp**. Bệnh viện A và Bệnh viện B cùng thuộc Sở Y tế. Gói còn có Trạm Y tế, Nhà thuốc và Bảo hiểm y tế.

## Các quy trình và đối chiếu với hợp đồng Y tế sẵn có

ID quy trình trong gói là ổn định vĩnh viễn. Nơi một ID trùng với cấu hình Y tế đã có của repo này, hai bên mô tả cùng một nghiệp vụ và phải giữ aligned:

| Quy trình của gói | Định nghĩa BPMN Y tế sẵn có (`workflows/`, Tầng 3) | Hợp đồng năng lực (`contracts/`) | Bản ghi lược đồ (`schemas/`) |
| --- | --- | --- | --- |
| `chuyentuyen` | `junctura_chuyen_tuyen` — `workflows/chuyen-tuyen.bpmn20.xml`, cùng luồng tiếp nhận và chuyển viện | `referral-summary`, `transfer-summary` | `clinic/clinic_referrals`, `hospital/hospital_admissions_v1` |
| `thanhtoan` | *(mới — không trùng `junctura_xac_minh_chi_phi`, quy trình đó là bảo hiểm xác minh chi phí, không phải duyệt chi)* | `claim-verify` (cùng mảnh chi phí điều trị) | `hospital/hospital_costs_v1`, `insurance/insurance_claims` |

Ghi chú ánh xạ:

- ID quy trình của gói là **khóa gọn không dấu gạch** (`chuyentuyen`, `thanhtoan`): bộ đọc gói yêu cầu `process/@id` của BPMN trùng `id` quy trình trong `pack.json`, còn chính sách nghi của Tầng 1 (DX-OS) chỉ nhận key `^[a-z][a-z0-9_]{2,63}$` — nên khóa gọn dùng chung cho cả hai nơi. `recordType` giữ nguyên ID công khai có dấu gạch (`chuyen-tuyen`, `thanh-toan`), và hai dạng viết là hai tên của cùng một nghiệp vụ, không phải một định danh dùng hai nơi.
- BPMN của gói gắn `flowable:candidateGroups` theo vai trò của từng bước. Gán nhóm `tiep-nhan-benh-vien-a` và `tiep-nhan-benh-vien-b` cho nhân viên tiếp nhận ở bệnh viện tương ứng.
- Trạm và bệnh viện mở hồ sơ bằng vai trò `y-ta`. Khi bắt đầu, ứng dụng chuyển giá trị trường `don-vi-nhan` vào biến quy trình `donViNhan`. Cổng chọn đơn vị giao bước tiếp nhận cho nhóm của A hoặc B. Bước tiếp nhận cho phép **Nhận**, **Trả lại** và **Chuyển viện**. Khi trả lại, ứng dụng kiểm lý do có nội dung sau khi bỏ khoảng trắng hai đầu và gửi biến `reason`.
- Khi chọn **Chuyển viện**, nhân viên chọn bệnh viện còn lại và xác nhận một trong hai lý do `qua-tai` hoặc `nguoi-benh-yeu-cau`. Khi hoàn tất bước xác nhận, ứng dụng cập nhật biến `donViNhan` từ trường `don-vi-nhan` và gửi mã lý do trong `decision` của cùng lượt hoàn tất. BPMN kiểm cả hai giá trị rồi quay lại cổng chọn đơn vị trong cùng một lượt chạy.
- `tests/pack.test.mjs` giữ bảng trên không trôi: nó kiểm key `junctura_chuyen_tuyen` vẫn tồn tại trong `workflows/`, hai ID quy trình của gói trùng bảng, mọi quyết định được định tuyến đúng và cả hai định nghĩa của gói qua chính sách nghi của DX-OS (`validateDefinition(includeTasks: true)`).

Quy trình chuyển tuyến lấy nơi tiếp nhận từ lựa chọn trên phiếu. Clinic có thể gửi trực tiếp đến A hoặc B. Khi bệnh viện chọn chuyển viện và ghi lý do, ca quay về bước tiếp nhận của bệnh viện còn lại. Kê đơn và phát thuốc đi qua các hợp đồng năng lực với đúng cơ sở kê đơn. Xem [ba biến thể demo](../demo/README.md#ba-biến-thể-chuyển-tuyến).

## Phiên bản tương thích

- Kho Workspace hỗ trợ: **`junctura-workspace` tại commit `73171dae8d50031a6d52c8dde7cfcd82bebb68ef`** (đó là nơi schema `schemas/pack.schema.json`, `schemas/units.schema.json` và bộ đọc `server/packs.mjs` được dùng để kiểm gói). Đổi bản Workspace phải chạy lại kiểm tra bên dưới.
- Kèm theo đó, `@junctura/ui` RC `0.1.0-rc` từ đúng bản Workspace này được kiểm tương thích với giao diện Y tế qua `ui-compat/` (xem [`ui-compat/README.md`](../ui-compat/README.md)).

## Chạy kiểm tra

Kiểm tra dùng schema và bộ đọc gói **của bản Workspace đã ghim** — không sao chép bộ kiểm:

```sh
# 1. Chuẩn bị checkout Workspace ở bản đã ghim (CI tự làm bước này)
git clone https://github.com/vku2-open-source-2026/junctura-workspace .junctura-workspace
git -C .junctura-workspace checkout 73171dae8d50031a6d52c8dde7cfcd82bebb68ef

# 2. Cài phụ thuộc bộ đọc gói (ajv, saxes) theo lockfile của Workspace
npm --prefix .junctura-workspace/server ci

# 3. Chạy kiểm gói (một phần của npm test; chạy riêng được)
npm test                      # hoặc: node --test tests/pack.test.mjs
```

Không có checkout Workspace thì `tests/pack.test.mjs` bỏ qua (không làm hỏng các kiểm khác); đặt `JUNCTURA_WORKSPACE_DIR` tường minh sẽ khiến kiểm tra fail thay vì bỏ qua.
