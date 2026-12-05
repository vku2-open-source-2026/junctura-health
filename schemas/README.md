<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Lược đồ bản ghi của gói Y tế

Thư mục này giữ bản nháp lược đồ cho mọi collection bản ghi mà Danh mục Y tế (`registry`) và
5 app Y tế (`clinic`, `hospital`, `pharmacy`, `insurance`, `myhealth`) sẽ đăng ký qua
`PUT /v2/data-schemas/{collection}`. Mỗi tệp JSON là đúng phần thân yêu cầu
(`CollectionSchemaWrite`): `schema` (chỉ các từ khoá được phép: `type`, `required`,
`properties`, `enum`, `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`, `items`,
`format` cho `date`/`date-time`), `indexed`, `uniqueKey`, `searchable`, `sensitive`.

`schemas/suite.schema.json` là JSON Schema (draft 2020-12) cho [`suite.json`](../suite.json)
ở gốc repo — bảng phiên bản của Junctura Suite, không phải `CollectionSchemaWrite` của lõi.

Quy ước chung:

- `uniqueKey` là mã định danh nghiệp vụ của bản ghi (mã người bệnh, mã phiếu, mã đơn thuốc…);
  khi có, trường đó cũng nằm trong `required` và `indexed`, và giá trị phải khớp
  `^[A-Za-z0-9_-]{1,128}$`. Chỉ đặt khoá duy nhất khi trường khoá đã được nguồn dữ liệu
  định nghĩa và có quy tắc tạo giá trị; mã ICD-10 có dấu chấm (`J06.9`) không khớp mẫu khoá
  của lõi, nên `registry/icd10` chỉ đánh chỉ mục `code` mà không đặt khoá duy nhất.
- Giá trị có thể là `null` (ví dụ `birthYear` của hồ sơ tiếp nhận người chưa biết năm sinh)
  được khai báo không gắn `type`; app giữ nguyên phần kiểm tra của mình (số nguyên trong
  khoảng, hoặc `null`). Định dạng lược đồ của lõi chưa hỗ trợ kiểu kết hợp `integer | null`.
- `indexed` chỉ gồm trường dùng để lọc hoặc sắp xếp thật sự; không đánh chỉ mục trường nhạy
  cảm dạng văn bản tự do.
- `sensitive` gồm mọi trường định danh hoặc y tế của người (họ tên, năm sinh, số định danh,
  điện thoại, địa chỉ, chẩn đoán, dị ứng, thuốc, ghi chú khám) và các mã/tiền liên kết tới
  hồ sơ cá nhân (mã đơn, mã phiếu, mã claim, khoản tiền của từng claim), cùng định danh
  nhân viên ghi bản ghi (`by`, `pharmacist`, `receivedBy`, `assessor`, `createdBy`).
- Chỉ khai báo trường thấy trong mã nguồn hoặc dữ liệu mẫu của từng app. Đường dẫn nguồn
  nằm ở cột cuối bảng dưới đây; đường dẫn tính từ gốc repo tương ứng. Các repo app
  (`~/junctura-{clinic,hospital,pharmacy,insurance,myhealth}`) chỉ được đọc.
  Trường không có nguồn (ví dụ bảng giá dịch vụ) không được khai báo.

## Điều kiện trước khi đăng ký

- **Cấp cứu (`hospital_emergency_requests_v1`)**: writer cập nhật bản ghi hai lần — gắn
  `executionId` và ghi `endedAt` — bằng `PATCH` qua `update()`. Lõi yêu cầu header
  `If-Match` cho collection đã đăng ký: writer phải đọc `ETag` mới của bản ghi, gửi
  `If-Match`, và khi xung đột phiên bản thì đọc lại bản ghi rồi đối chiếu trước khi thử lại.
- **Clinic chuyển SQLite sang bản ghi Core**: `no_known_allergies` đổi từ `0/1` sang
  boolean; thuộc tính tùy chọn đang có SQL `NULL` bị bỏ khỏi JSON khi xuất.
- **MyHealth**: trường tùy chọn chưa khai được biểu diễn bằng chuỗi rỗng `""` (đúng dạng
  `shape()` trả về); `updatedAt` luôn có ở mọi bản ghi đã lưu.

| App chủ | Collection | Mô tả | Khoá duy nhất | Trường chỉ mục | Trường nhạy cảm | Nguồn (tệp) |
|---|---|---|---|---|---|---|
| registry | `patients` | Danh mục người bệnh dùng chung cho nhóm app Y tế | `patientId` | `patientId` | `patientId`, `subject`, `patientName`, `birthYear`, `sex`, `ward`, `phone`, `insuranceNo` | `seed/generate.mjs`; `junctura-clinic/server/data.mjs` (bảng `patients`) |
| registry | `icd10` | Danh mục mã bệnh ICD-10 | — | `code` | — | Bộ mã ICD-10 được xác minh quyền sử dụng theo cấu hình triển khai. Mã `DEMO-` dùng `seed/catalog/diagnoses.json` và không thuộc collection này. |
| registry | `drugs` | Danh mục thuốc (tên + hàm lượng) | — | `name` | — | `seed/catalog/drugs.mjs` (`HOSPITAL_DRUGS`) |
| registry | `vaccines` | Danh mục vắc xin (mã, tên, số mũi của lịch tiêm) | `code` | `code` | — | `seed/catalog/vaccines-adult.mjs`; `junctura-clinic/server/vaccines.mjs` |
| registry | `service_prices` | Bảng giá dịch vụ — chưa có nguồn, để trống | — | — | — | — |
| clinic | `clinic_patients` | Hồ sơ người bệnh của trạm | `patientId` | `patientId`, `subject` | `patientId`, `subject`, `patientName`, `birthYear`, `sex`, `ward`, `phone`, `insuranceNo`, `noKnownAllergies` | `junctura-clinic/server/data.mjs` (bảng `patients`, `get`, `createPatient`, `setInsurance`) |
| clinic | `clinic_allergies` | Dị ứng đã ghi nhận của người bệnh | — | `patientId` | `patientId`, `substance`, `severity`, `reaction` | `junctura-clinic/server/data.mjs` (bảng `allergies`, `setAllergies`) |
| clinic | `clinic_conditions` | Bệnh mạn tính | — | `patientId`, `since` | `patientId`, `code`, `name`, `since` | `junctura-clinic/server/data.mjs` (bảng `conditions`, `addCondition`) |
| clinic | `clinic_medications` | Thuốc đang dùng / đã ngừng | — | `patientId`, `since`, `stoppedOn` | `patientId`, `name`, `dose`, `since`, `stoppedOn` | `junctura-clinic/server/data.mjs` (bảng `medications`, `addMedication`, `stopMedication`) |
| clinic | `clinic_encounters` | Lần khám (lý do, chẩn đoán, sinh hiệu, đơn, dặn dò) | — | `patientId`, `date` | `patientId`, `date`, `reason`, `diagnosis`, `vitals`, `notes`, `advice`, `prescriptions`, `by` | `junctura-clinic/server/data.mjs` (bảng `encounters`, `addEncounter`, `encounterOf`) |
| clinic | `clinic_vaccinations` | Mũi tiêm đã ghi | — | `patientId`, `code`, `date` | `patientId`, `vaccine`, `code`, `date`, `doseNumber`, `lot`, `by` | `junctura-clinic/server/data.mjs` (bảng `vaccinations`, `addVaccination`, `vaccinationsOf`) |
| clinic | `clinic_queue` | Hàng chờ khám trong ngày | — | `day`, `ticket`, `state`, `patientId`, `stationId` | `patientId`, `reason`, `by` | `junctura-clinic/server/data.mjs` (bảng `queue`, `queueItem`, `enqueue`, `moveQueue`) |
| clinic | `clinic_referrals` | Phiếu chuyển tuyến | `referralId` | `referralId`, `patientId`, `issuedAt`, `status` | `referralId`, `patientId`, `reason`, `provisionalDiagnosis`, `treatmentGiven`, `by` | `junctura-clinic/server/data.mjs` (bảng `referrals`, `addReferral`, `referralOf`, `setReferralStatus`) |
| clinic | `clinic_settings` | Cài đặt trạm (`aiSummary`/`aiModel`, giá trị boolean) | `key` | `key` | — | `junctura-clinic/server/data.mjs` (bảng `settings`, `DEFAULTS`, `updateSettings`) |
| hospital | `hospital_admissions_v1` | Tiếp nhận người bệnh chuyển tuyến | `operationId` | `operationId`, `patientSubject`, `referralId`, `urgency` | `patientSubject`, `patientName`, `birthYear`, `sex`, `referralId`, `createdBy` | `junctura-hospital/server/admissions.mjs` |
| hospital | `hospital_costs_v1` | Chi phí điều trị (hạng mục, tổng tiền, mã hồ sơ BHXH) | `requestId` | `requestId`, `admissionId`, `patientSubject`, `claimId` | `patientSubject`, `patientName`, `birthYear`, `sex`, `items`, `amountVnd`, `claimId`, `admissionId`, `noteId`, `createdBy` | `junctura-hospital/server/costs.mjs` |
| hospital | `hospital_exam_notes_v1` | Ghi chú khám (lý do, khai thác, chẩn đoán, kế hoạch) | `requestId` | `requestId`, `admissionId`, `patientSubject` | `patientSubject`, `reason`, `findings`, `diagnosis`, `plan`, `admissionId`, `createdBy` | `junctura-hospital/server/examinations.mjs` |
| hospital | `hospital_prescriptions_v1` | Đơn thuốc bệnh viện kê | `requestId` | `requestId`, `admissionId`, `issuedAt`, `patientSubject`, `prescriptionCode` | `patientSubject`, `patientName`, `birthYear`, `sex`, `items`, `overrideReason`, `allergyReview`, `prescriptionCode`, `admissionId`, `noteId`, `createdBy` | `junctura-hospital/server/prescriptions.mjs` |
| hospital | `hospital_emergency_requests_v1` | Yêu cầu truy cập cấp cứu (tóm tắt, dị ứng) | `operationId` | `operationId` | `patientSubject`, `justification`, `createdBy` | `junctura-hospital/server/emergency.mjs` |
| pharmacy | `dispensations` | Lần phát thuốc hoặc từ chối theo mã đơn | — | `prescriptionCode`, `outcome`, `at` | `prescriptionCode`, `patient`, `items`, `allergyOverride`, `reason`, `pharmacist`, `pharmacistName` | `junctura-pharmacy/server/app.mjs` (`dispense`, `refuse`); `junctura-pharmacy/server/dispensing.mjs`; `junctura-pharmacy/scripts/seed-activity.mjs` (`simulated`) |
| pharmacy | `settings` | Cài đặt nhà thuốc (ngưỡng sắp hết, số ngày sắp hết hạn) | — | `at` | `by` | `junctura-pharmacy/server/settings.mjs`; `junctura-pharmacy/server/app.mjs` (`settingsRoute`) |
| pharmacy | `stock-receipts` | Phiếu nhập kho (thuốc, hàm lượng, lô, số lượng, hạn dùng) | — | `name`, `expiresAt` | `receivedBy` | `junctura-pharmacy/server/stock.mjs` (`receive`); `junctura-pharmacy/server/app.mjs` (`receiveStock`) |
| insurance | `insurance_claims` | Yêu cầu thanh toán chờ giám định | `claimId` | `claimId`, `subject`, `submittedAt` | `subject`, `requestedAmountVnd` | `seed/data/insurance.json`; `junctura-insurance/server/data.mjs` (`buildInsuranceData`) |
| insurance | `checks` | Kết quả đối chiếu có/không của từng lần kiểm | — | `claimId`, `at` | `claimId`, `assessor`, `assessorName` | `junctura-insurance/server/event-log.mjs` (`createChecks`); `junctura-insurance/server/app.mjs` (route đối chiếu) |
| insurance | `decisions` | Quyết định giám định (chấp nhận, từ chối, yêu cầu giải trình) | — | `claimId`, `kind`, `at` | `claimId`, `amountVnd`, `assessor`, `assessorName`, `reason` | `junctura-insurance/server/event-log.mjs` (`createDecisions`); `junctura-insurance/server/app.mjs` (route quyết định) |
| insurance | `settlements` | Đợt chi trả các hồ sơ đã chấp nhận | `settlementId` | `settlementId`, `at` | `claimIds`, `createdBy`, `createdByName` | `junctura-insurance/server/event-log.mjs` (`createSettlements`); `junctura-insurance/server/claims.mjs` (`planSettlement`) |
| myhealth | `myhealth_profiles` | Thông tin người bệnh tự khai (liên hệ khẩn cấp, nhóm máu, ghi chú) | `subject` | `subject` | `subject`, `contactName`, `contactPhone`, `bloodType`, `note` | `junctura-myhealth/server/profile.mjs`; `junctura-myhealth/server/app.mjs` (`PUT /api/profile`) |

Ghi chú khác:

- `call-log`, `staff-actions`, bảng `audit` không có collection riêng; chúng chuyển sang
  nhật ký của Tầng 1. `stations` chuyển sang directory; `flagged_access` của MyHealth
  chuyển sang phần nhật ký truy cập của MyHealth, không phải bản ghi nghiệp vụ.
- Tồn kho nhà thuốc là trường số (`quantity` trong `stock-receipts`) để lõi có thể trừ
  nguyên tử.
- `kind` (`hospital-*-v1`) được khai báo bằng `enum` một phần tử vì mã nguồn kiểm tra giá
  trị này trên mọi bản ghi đọc về.
- `createdBy` của Hospital được khai báo kèm `required` lồng (`subject`, `displayName`) ở
  những schema mà reader kiểm tra hai trường này khi đọc.
- `executionId` và `endedAt` của yêu cầu cấp cứu bắt đầu là `null` nên không gắn `type`;
  quy tắc UUID và ngày giờ vẫn do app kiểm tra khi đọc.
- Writer phát/từ chối của Pharmacy ghi `dispensations` đầy đủ (gồm `patient`) nhưng response
  cho trình duyệt bỏ `patient`; script `seed-activity` ghi bản ghi giả lập không có `patient`
  và có `simulated: true`, nên `patient` chỉ là trường tùy chọn. `items` chỉ có ở lần phát
  thuốc, `reason` chỉ có ở lần từ chối nên hai trường này không nằm trong `required`.
  `settings` là append-only: mỗi lần lưu là một bản ghi mới, bản ghi có `at` mới nhất đang có
  hiệu lực. `expiresAt` của phiếu nhập kho nhận cả ngày (`YYYY-MM-DD`) lẫn date-time nên không
  gắn `format`; app kiểm tra định dạng.

## Câu hỏi

1. **`pharmacy/dispensations`**: chưa đặt khoá duy nhất vì một mã đơn có thể bị từ chối rồi
   phát sau đó, nên `prescriptionCode` lặp lại. Cần chốt có thêm mã lần phát riêng không.
   Pharmacy còn ghi `stock-adjustments` (điều chỉnh kho) nhưng collection đó ngoài phạm vi
   ba collection của nhiệm vụ này và chưa có lược đồ.
2. **`registry/drugs`**: khoá tự nhiên là cặp `name` + `strength` nhưng `uniqueKey` chỉ nhận
   một trường. Hiện chưa đặt khoá duy nhất; cần chốt (thêm trường khoá tổng hợp hay chấp nhận
   trùng).
3. **`registry/service_prices`**: đã bỏ hai trường phác thảo `service`/`priceVnd`; lược đồ
   để trống cho đến khi có danh mục bảng giá thật làm nguồn.
4. **`insurance/decisions`**: bộ giá trị của `kind` (chấp nhận / từ chối / yêu cầu giải trình)
   không thấy giá trị chuẩn trong mã; hiện để chuỗi tự do.
5. **`clinic_patients`**: cột `created_at` (thời điểm tạo gốc) chưa đưa vào bản ghi; cần chốt
   có cần giữ khi nhập dữ liệu cũ không. `updatedAt` và `vaccinationsUpdatedAt` đã chốt giữ
   lại vì các bản tóm tắt dùng chúng.
6. **Workspace**: thiết kế yêu cầu mã hồ sơ Workspace trên bản ghi Clinic, nhưng writer
   Clinic hiện tại chưa có tên trường cho nó; chốt ánh xạ trước khi đăng ký.
