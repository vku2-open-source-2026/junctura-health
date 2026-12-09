<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Dữ liệu của Junctura Health

Một **collection** là nhóm bản ghi mà một ứng dụng quản lý trong kho Tầng 1. Một **resource** là mẫu dữ liệu FHIR mà ứng dụng lưu hoặc trao đổi theo hợp đồng. Một resource có thể tham chiếu resource khác bằng loại và ID, chẳng hạn phiếu chuyển viện trỏ về phiếu trước. Các ứng dụng xin dữ liệu qua Tầng 1, nơi kiểm quyền, đồng thuận theo cơ sở và ghi nhật ký truy cập.

| Nơi quản lý dữ liệu | Collection và resource liên quan |
| --- | --- |
| Trạm y tế (Clinic) | Hồ sơ người bệnh, lượt khám, chẩn đoán, dị ứng và phiếu chuyển tuyến. Trao đổi bằng `Patient`, `Encounter`, `Condition`, `AllergyIntolerance` và `ServiceRequest`. |
| Bệnh viện A và B | Mỗi bệnh viện quản lý lượt tiếp nhận, khám, chuyển viện và đơn thuốc của cơ sở mình. Hồ sơ chuyển viện gom các resource liên quan vào `Bundle`. Đơn dùng `MedicationRequest`. |
| Nhà thuốc (Pharmacy) | Ghi lần phát thuốc bằng `MedicationDispense` và báo cho đúng bệnh viện đã kê đơn. |
| Danh mục y tế | Danh mục thuốc có tên và nhóm do Junctura quản lý, dùng để đối chiếu dị ứng. Đơn thuốc và dị ứng chia sẻ bằng FHIR dùng tên dạng văn bản. |
| Insurance, MyHealth và tiêm chủng | Chi phí, giám định, hồ sơ tự khai, đồng thuận và bản ghi tiêm tiếp tục dùng định dạng hiện có. |

Tên collection và lược đồ được ghi trong [danh mục lược đồ bản ghi](../schemas/README.md). Các trường dùng để chia sẻ theo [FHIR R4 với tập resource và trường chọn lọc](FHIR.md) tùy mục đích. Ví dụ, gói xác minh đơn chỉ mang họ tên và năm sinh để dược sĩ đối chiếu.

## Người bệnh giả lập

| Người bệnh | Dữ liệu dùng trong demo |
| --- | --- |
| Nguyễn Văn An | Có ghi nhận dị ứng Penicillin. Dữ liệu mẫu có lượt khám ở trạm, phiếu đến Bệnh viện A và đơn nháp Amoxicillin để thử cảnh báo thuốc trùng nhóm. Có thể mở một phiếu mới đến Bệnh viện B để diễn biến thể đi thẳng. |
| Trần Thị Bình | Có ghi nhận dị ứng Aspirin. Dữ liệu mẫu có lượt khám ở trạm và cả hai bệnh viện. Lượt khám tại A ghi hình thức kết thúc là chuyển viện, phiếu A → B nối với phiếu ban đầu và B có đơn Salbutamol dạng hít. |

Các tệp trong [dữ liệu FHIR mẫu](../seed/data/) dùng để kiểm lược đồ và minh họa các resource liên kết. Bộ nạp `demo:seed` nạp dữ liệu nghiệp vụ mẫu từ `seed/legacy/`, gồm dữ liệu tại Clinic, Bệnh viện A và Insurance. Tạo mới ca Bệnh viện B và lần phát thuốc trên giao diện khi diễn demo. Mọi tên và hồ sơ trong hai bộ mẫu đều giả lập. Xem [hướng dẫn demo](../demo/README.md).
