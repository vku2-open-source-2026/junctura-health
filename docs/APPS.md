<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Tính năng các ứng dụng Junctura Health

Mỗi app phục vụ công việc của một nhóm người dùng và có thể dùng độc lập. Junctura (Tầng 1) kết nối các app. Mỗi app dùng định danh riêng để gọi thẳng Tầng 1. Tầng 1 kiểm tra đồng thuận, cấp vé dùng một lần và ghi nhật ký kiểm toán. Các app chỉ trao đổi dữ liệu theo [hợp đồng năng lực](../contracts/README.md). Xem cách thiết kế giao diện trong [`DESIGN.md`](DESIGN.md).

## 1. Nguyên tắc chung

- Người dùng vào trang landing, đăng nhập bằng Junctura rồi mở không gian làm việc có nhiều tab.
- Mỗi app lưu bản ghi nghiệp vụ của mình ở Tầng 1 qua `/v2/data` bằng `@junctura/server-client`. App khai báo lược đồ bằng `PUT /v2/data-schemas/<collection>` và gửi kèm `If-Match` khi sửa bản ghi. App không lưu dữ liệu cục bộ bằng SQLite, tệp hay volume. App cũng không đọc database của app khác.
- Người dùng tạo và sửa dữ liệu nghiệp vụ của mình. Dữ liệu mẫu chỉ để bắt đầu.
- Khi cần dữ liệu từ app khác, app gọi năng lực qua Junctura bằng vé dùng một lần, kèm `context` (mục đích, người bệnh). Để cung cấp dữ liệu, app đổi vé rồi trả đúng dữ liệu theo hợp đồng.
- App lấy vai trò từ tài khoản Junctura (`clinic-staff`, `physician`, `pharmacist`, `claims-assessor`, `patient`) và từ chối tài khoản không thuộc app.
- Mỗi app có tab "Nhật ký" ghi các lần gửi và nhận dữ liệu qua Junctura.

## 2. Clinic: trạm y tế

**Người dùng:** y sĩ, điều dưỡng, quản lý trạm. Nhân viên có thể thuộc một hoặc nhiều trạm và chọn trạm đang làm việc ở đầu trang. Quản lý xem tổng hợp các trạm mình phụ trách. Cần bổ sung hai trạm vào dữ liệu mẫu.

| Tab | Chức năng |
| --- | --- |
| Tổng quan | Xem số ca hôm nay, hàng đợi, người bệnh có dị ứng nặng đang chờ, mũi tiêm quá hạn hoặc sắp đến hạn, phiếu chuyển tuyến đã gửi và việc cần làm |
| Tiếp đón | Tìm hoặc đăng ký người bệnh (họ tên, năm sinh, giới, phường, điện thoại, mã BHYT giả lập). Lấy số và đánh dấu ưu tiên (khẩn, trẻ nhỏ, người cao tuổi) |
| Khám bệnh | Mở hồ sơ có thanh định danh. Ghi lý do khám, sinh hiệu, chẩn đoán và xử trí. Có thể nhập tay chẩn đoán hoặc chọn từ danh mục mẫu của Health. Kê thuốc từ danh mục. App cảnh báo nếu thuốc kê trùng với dị ứng đã ghi nhận. Xem tiền sử, dị ứng và thuốc đang dùng |
| Tiêm chủng | Xem lịch tiêm theo độ tuổi và các mũi quá hạn. Khi ghi mũi tiêm, nhập vắc xin, số thứ tự mũi, lô và ngày tiêm |
| Chuyển tuyến | Tạo phiếu ghi bệnh viện tiếp nhận, mức khẩn, lý do, chẩn đoán sơ bộ và xử trí đã thực hiện. Theo dõi trạng thái và xem bệnh viện đã truy cập lúc nào |
| Báo cáo | Xem số ca theo ngày, nhóm bệnh và phường. Xem báo cáo tiêm chủng, chuyển tuyến và xuất CSV |
| Nhật ký | Xem mỗi lần Junctura gọi năng lực của trạm, gồm bên gọi, mục đích, có phải truy cập cấp cứu hay không, thời điểm và kết quả |
| Quản lý trạm | Quản lý nhân viên, vai trò và danh sách trạm |

**Dữ liệu nhập:** người bệnh, lượt khám, sinh hiệu, chẩn đoán, đơn thuốc, mũi tiêm, phiếu chuyển tuyến.
**Cung cấp qua Junctura:** `pre-visit-summary`, `allergy-list`, `vaccination-history`, `referral-summary`.
**Tóm tắt AI:** tóm tắt lịch sử khám trong hồ sơ.

## 3. Hospital: bệnh viện

**Người dùng:** nhân viên tiếp nhận, bác sĩ.

| Tab | Chức năng |
| --- | --- |
| Hàng đợi | Xem danh sách người bệnh chờ khám, xếp theo mức khẩn. Mỗi người có trạng thái riêng |
| Tiếp nhận | Nhập mã người bệnh trên phiếu chuyển tuyến hoặc mã từ MyHealth để lấy `referral-summary` (mục đích `referral_intake`). Nếu chưa có đồng thuận, app hiển thị trạng thái và hướng dẫn nhờ người bệnh cấp đồng thuận hoặc truy cập cấp cứu |
| Khám | Xem thanh định danh, thông tin tiêm chủng, tóm tắt trước khám và dị ứng do trạm gửi. Tóm tắt và dị ứng có nhãn nguồn và độ mới. Bác sĩ ghi lượt khám tại bệnh viện, kê đơn có cảnh báo dị ứng và tạo mã đơn |
| Cấp cứu | Khi bị chặn truy cập, nhập lý do và xác nhận qua hai bước. App hiển thị `pre-visit-summary` và `allergy-list` cùng dải "Truy cập cấp cứu". Tab này cũng có lịch sử truy cập cấp cứu |
| Đơn thuốc | Xem các đơn đã kê và trạng thái phát thuốc của từng đơn |
| Chi phí | Xem hồ sơ chi phí điều trị của từng lượt khám và trạng thái thanh toán bảo hiểm |
| Nhật ký | Xem các lần Junctura gọi lấy dữ liệu của bệnh viện và các lần bệnh viện gọi trạm |

**Dữ liệu nhập:** lượt khám, đơn thuốc, hồ sơ chi phí.
**Gọi qua Junctura:** `referral-summary`, `pre-visit-summary`, `allergy-list`, `vaccination-history`.
**Cung cấp qua Junctura:** `prescription-verify`, `claim-verify`.
**Tóm tắt AI:** gói hồ sơ nhận từ trạm thành một đoạn để bác sĩ đọc nhanh.

## 4. MyHealth: sổ sức khỏe của tôi

**Người dùng:** người bệnh và người nhà. App ưu tiên giao diện điện thoại, dùng chữ lớn và từ ngữ đời thường.

| Tab | Chức năng |
| --- | --- |
| Tổng quan | Xem có bao nhiêu bên đang được phép xem dữ liệu của tôi, lần truy cập gần nhất, các yêu cầu chờ tôi xử lý và nhắc tiêm |
| Đồng thuận | Cấp đồng thuận có thời hạn theo từng bên và từng mục đích. Có thể gia hạn, thu hồi và xem lịch sử đồng thuận |
| Ai đã xem | Xem nhật ký truy cập dữ liệu của tôi và lọc theo bên truy cập và thời gian. App đánh dấu các lần truy cập cấp cứu |
| Cấp cứu | Xem lý do và người thực hiện từng lần truy cập cấp cứu. Xác nhận nếu thấy hợp lý hoặc báo cáo nếu thấy không hợp lý |
| Thông tin của tôi | Tự khai thông tin liên hệ khẩn cấp, nhóm máu và ghi chú. Lấy mã QR hoặc mã để đưa cho nơi khám |
| Cài đặt | Chỉnh cỡ chữ, chế độ sáng/tối và ngôn ngữ |

**Dữ liệu nhập:** thông tin tự khai, lựa chọn đồng thuận.
**Dùng qua Junctura:** người bệnh dùng API dành cho chủ dữ liệu để quản lý đồng thuận, xem nhật ký truy cập và rà soát các lần truy cập cấp cứu vào dữ liệu của mình.
**Câu hỏi mở:** cần thêm một hợp đồng để người bệnh xem được hồ sơ do trạm và bệnh viện ghi (ví dụ `health-record-view`, mục đích `patient_access`). Chốt hợp đồng trong một Issue riêng trước khi làm tab "Hồ sơ".
**Tóm tắt AI:** dùng lời dễ hiểu để tóm tắt những gì đã xảy ra với dữ liệu của tôi trong tháng.

## 5. Pharmacy: nhà thuốc

**Người dùng:** dược sĩ.

| Tab | Chức năng |
| --- | --- |
| Xác minh đơn | Nhập hoặc quét mã đơn. Gọi `prescription-verify` để xem đơn có hợp lệ không, khi nào hết hạn, gồm những thuốc nào và đã phát chưa. Gọi `allergy-list` (mục đích `dispensing`). Kết quả cho biết ngay đơn có hợp lệ không và có cảnh báo dị ứng nào |
| Phát thuốc | Xác nhận từng dòng thuốc, số lượng và lô. App chặn phát thuốc nếu đơn hết hạn hoặc đã phát |
| Lịch sử | Xem các lần phát thuốc và từ chối phát, kèm lý do |
| Kho | Xem danh mục thuốc, số lượng và hạn dùng. App cảnh báo khi thuốc sắp hết hàng hoặc sắp hết hạn |
| Nhật ký | Xem các lần nhà thuốc gọi Junctura |

**Dữ liệu nhập:** thông tin phát thuốc và kho.
**Gọi qua Junctura:** `prescription-verify`, `allergy-list`.

## 6. Insurance: bảo hiểm

**Người dùng:** giám định viên.

| Tab | Chức năng |
| --- | --- |
| Hàng chờ | Xem các yêu cầu thanh toán đã nhận và lọc theo cơ sở, số tiền hoặc trạng thái |
| Đối chiếu | Gọi `claim-verify` (mục đích `claim_review`) cho từng yêu cầu. Kết quả **chỉ cho biết có khớp hay không**. Giám định viên ghi quyết định (chấp nhận, từ chối, yêu cầu giải trình) và lý do |
| Báo cáo | Xem tỷ lệ không khớp theo cơ sở và thời gian, cùng tổng số tiền được chấp nhận và bị từ chối |
| Nhật ký | Xem các lần bảo hiểm gọi Junctura |

**Dữ liệu nhập:** quyết định giám định.
**Gọi qua Junctura:** `claim-verify`.
**Quy tắc riêng tư:** app chỉ nhận câu trả lời có/không và không bao giờ hiện chẩn đoán hay chi tiết điều trị.

## 7. Landing của từng app

Mỗi app có landing riêng theo mẫu ở mục 6 của [`DESIGN.md`](DESIGN.md).

| App | Ba điều cần nói với người dùng |
| --- | --- |
| Clinic | Ghi lượt khám nhanh · Theo dõi đủ các mũi tiêm · Chuyển tuyến mà không cần nhập lại từ đầu |
| Hospital | Có sẵn tóm tắt khi tiếp nhận người bệnh · Thấy dị ứng trước khi kê đơn · Truy cập cấp cứu theo quy trình rõ ràng, có rà soát |
| MyHealth | Bạn chọn ai được xem dữ liệu · Xem ai đã truy cập · Thu hồi đồng thuận bất cứ lúc nào |
| Pharmacy | Xác minh đơn trong vài giây · Thấy cảnh báo dị ứng trước khi phát thuốc · Không cần xem cả hồ sơ |
| Insurance | Đối chiếu chi phí nhanh · Không nhận dữ liệu điều trị · Lưu lý do của mỗi quyết định |

## 8. AI tóm tắt

- AI chỉ tóm tắt nội dung có sẵn trong hồ sơ. Tính năng này không chẩn đoán, không đề xuất điều trị hay thuốc và không đưa ra quyết định.
- Tính năng AI mặc định tắt. Khi chưa cấu hình, app tóm tắt theo mẫu có sẵn mà không cần mô hình.
- Có thể cấu hình endpoint tương thích với giao diện chat phổ biến (có thể dùng mô hình tự host). Hiện mới có khung gọi API, chưa tích hợp sâu vào luồng sử dụng.
- App luôn hiện nhãn "Tóm tắt do AI tạo, cần kiểm tra lại với hồ sơ gốc" và liên kết đến dữ liệu gốc.
- Khi demo, app chỉ gửi dữ liệu giả lập. Khi dùng dịch vụ ngoài, phải thông báo rõ cho người bệnh và có đồng thuận của họ. App không ghi nội dung hồ sơ vào nhật ký ứng dụng.
- Giao diện dùng thành phần `AiSummaryPanel`.

## 9. Kịch bản demo qua các app

1. **MyHealth:** An cấp đồng thuận cho bệnh viện xem tiền sử để điều trị, có hiệu lực 120 ngày.
2. **Clinic:** Y sĩ tạo phiếu chuyển tuyến `CT-2026-000123` cho An.
3. **Hospital:** Nhân viên tiếp nhận An và thấy tóm tắt trước khám từ trạm. Khi bác sĩ kê Amoxicillin, app cảnh báo An dị ứng nặng với Penicillin.
4. **Pharmacy:** Dược sĩ xác minh đơn `DT-2026-004521`. App hiện cảnh báo dị ứng, sau đó dược sĩ phát thuốc.
5. **Insurance:** Giám định viên đối chiếu hồ sơ `HS-0L5HE99LTOGN3XSFROHPJ5E9J`. Kết quả khớp và app không hiện chẩn đoán.
6. **MyHealth:** An xem ai đã truy cập dữ liệu của mình rồi thu hồi đồng thuận đã cấp cho bệnh viện. Bệnh viện thử truy cập lại và bị chặn.
7. **Cấp cứu (Bình):** Bệnh viện bị chặn vì Bình chưa cấp đồng thuận. Bệnh viện xin truy cập cấp cứu và nêu lý do. Bình thấy lần truy cập đó trong MyHealth.

## 10. Mức độ làm

| App | Mức | Ghi chú |
| --- | --- | --- |
| Clinic | Sâu | Có nhiều phần nhập liệu nhất và hỗ trợ nhiều trạm |
| Hospital | Sâu | Luồng tiếp nhận, kê đơn và cấp cứu |
| MyHealth | Sâu | Đồng thuận và nhật ký tạo nên nét riêng của Junctura |
| Pharmacy | Vừa | Xác minh đơn, phát thuốc và quản lý kho ở mức đơn giản |
| Insurance | Vừa | Hàng chờ, đối chiếu và báo cáo |
