<!--
SPDX-FileCopyrightText: 2026 Junctura Contributors
SPDX-License-Identifier: Apache-2.0
-->

# Phân tích trải nghiệm và bố cục ứng dụng

Tài liệu bắt đầu từ công việc của người dùng để xác định cần những màn hình nào, đặt ở đâu và người dùng chuyển qua lại thế nào. Clinic là ví dụ chính vì có luồng công việc dài nhất. Mục 7 mô tả cách các app khác dùng lại bố cục này. Xem quy tắc hiển thị an toàn ở [`DESIGN.md`](DESIGN.md) và tính năng từng app ở [`APPS.md`](APPS.md).

## 1. Bối cảnh làm việc ở Clinic

- Ở trạm y tế phường hoặc phòng khám nhỏ, một đến ba nhân viên dùng chung một máy. Người bệnh đến liên tục.
- Mỗi ca khám chỉ kéo dài vài phút. Y sĩ vừa quan sát người bệnh vừa nhập liệu. Họ thường phải dừng tay để gọi người kế tiếp, nghe điện thoại hoặc trả lời người nhà.
- Nhiều người bệnh là người cao tuổi hoặc trẻ nhỏ. Có người không nhớ rõ tiền sử và dị ứng của mình. Sai sót liên quan đến dị ứng và thuốc là nghiêm trọng nhất.
- Mạng và máy không ổn định. Nếu mất phần đang nhập, cả hàng phải chờ lâu hơn.
- Một trạm có thể có nhiều điểm làm việc, như quầy tiếp đón, phòng khám và phòng tiêm. Người quản lý phụ trách nhiều trạm.

## 2. Người dùng

| Vai trò | Việc chính | Điều họ cần nhất | Điều làm họ bỏ app |
| --- | --- | --- | --- |
| Điều dưỡng, tiếp đón | Tìm hoặc đăng ký người bệnh, đo sinh hiệu, xếp hàng, tiêm chủng | Tìm người bệnh trong vài giây, chỉ điền ít ô bắt buộc và thấy ngay ai đang chờ | Phải mở nhiều trang để đăng ký một người |
| Y sĩ, bác sĩ | Khám, ghi bệnh án, kê thuốc, chuyển tuyến | Thấy ngay dị ứng và tiền sử, thấy cảnh báo khi kê thuốc, gọi người kế tiếp bằng một thao tác | Hồ sơ nằm rải rác, cảnh báo ở trang khác hoặc dữ liệu đang nhập bị mất |
| Quản lý trạm | Theo dõi ca khám, mũi tiêm quá hạn, chuyển tuyến, báo cáo và nhân viên | Thấy việc còn tồn đọng và xuất được số liệu | Phải tự tổng hợp báo cáo |
| Người kiểm tra (đơn vị chủ quản) | Xem ai đã truy cập dữ liệu và vào lúc nào | Lọc được nhật ký và thấy mục đích, kết quả của mỗi lần truy cập | Không đọc được nhật ký |

## 3. Nhịp một ngày

| Lúc | Người dùng muốn |
| --- | --- |
| Đầu ngày | Xem số người có hẹn hôm nay, số mũi tiêm đến hạn và số phiếu chuyển tuyến chờ phản hồi |
| Trong ngày | Tiếp đón rồi gọi người bệnh vào khám. Sau khi khám và ghi bệnh án, kê thuốc, tiêm hoặc chuyển tuyến. Hoàn tất ca rồi gọi người kế tiếp. |
| Giữa ca, bị ngắt quãng | Quay lại hồ sơ của người đang khám và tiếp tục nhập từ chỗ đã dừng |
| Cuối ngày | Xem ca nào còn dở rồi đóng ca |
| Cuối tháng | Xuất báo cáo về ca khám, nhóm bệnh, tiêm chủng và chuyển tuyến |

Màn hình đầu tiên dành cho hàng đợi và việc còn tồn đọng. Để biểu đồ ở màn hình khác.

## 4. User story của Clinic

Các mục **P1** làm trong bản đầu. Các mục **P2** để bản sau.

| Mã | Vai trò | Tôi muốn | Để | Ưu tiên |
| --- | --- | --- | --- | --- |
| C1 | Điều dưỡng | tìm người bệnh theo họ tên, số điện thoại, mã hồ sơ hoặc mã BHYT từ bất kỳ màn hình nào | khỏi phải mở trang tìm kiếm | P1 |
| C2 | Điều dưỡng | chỉ điền các trường cần thiết khi đăng ký người bệnh mới và nhận số thứ tự | đưa người bệnh vào hàng đợi trong chưa đầy một phút | P1 |
| C3 | Điều dưỡng | đánh dấu ưu tiên (khẩn, trẻ nhỏ, người cao tuổi) | người cần ưu tiên được khám trước | P1 |
| C4 | Y sĩ | xem hàng đợi, mức ưu tiên và thời gian chờ rồi bấm một nút để gọi người tiếp theo | khỏi phải xem giấy | P1 |
| C5 | Y sĩ | thấy ngay tên, tuổi, trạng thái dị ứng và các cảnh báo hiện có khi mở hồ sơ | tránh bỏ sót thông tin ảnh hưởng đến an toàn người bệnh | P1 |
| C6 | Y sĩ | ghi lượt khám (lý do, sinh hiệu, chẩn đoán từ danh mục, xử trí) và để app tự lưu nháp | giữ được dữ liệu khi phải dừng giữa chừng | P1 |
| C7 | Y sĩ | kê thuốc từ danh mục và được cảnh báo khi thuốc trùng dị ứng đã ghi nhận | tránh kê sai | P1 |
| C8 | Y sĩ | xem các lần khám trước, thuốc đang dùng và lịch sử tiêm chủng của người bệnh | đưa ra quyết định phù hợp | P1 |
| C9 | Điều dưỡng | xem mũi tiêm quá hạn hoặc sắp đến hạn và ghi mũi tiêm (vắc xin, số thứ tự mũi, lô) | tiêm đủ và đúng lịch | P1 |
| C10 | Y sĩ | tạo phiếu chuyển tuyến (bệnh viện, mức khẩn, lý do, xử trí đã làm) và theo dõi trạng thái phiếu | bệnh viện tiếp nhận nhanh khi người bệnh đến | P1 |
| C11 | Y sĩ | biết bệnh viện xem phiếu vào lúc nào | chắc rằng bệnh viện đã nhận phiếu | P2 |
| C12 | Y sĩ | xem bản tóm tắt hồ sơ do AI tạo, có nhãn nguồn, khi đơn vị bật tính năng | nắm nhanh hồ sơ của người đã khám nhiều lần | P2 |
| C13 | Quản lý | thấy ca khám còn dở, mũi tiêm quá hạn và phiếu chuyển tuyến chưa có phản hồi | xử lý trước khi phát sinh sự cố | P1 |
| C14 | Quản lý | lập báo cáo theo ngày, nhóm bệnh, phường và tiêm chủng rồi xuất CSV | nộp báo cáo | P2 |
| C15 | Quản lý | xem nhật ký từng lần Junctura gọi dữ liệu của trạm (bên gọi, mục đích, cấp cứu, kết quả) | biết dữ liệu đi đâu | P1 |
| C16 | Quản lý | quản lý nhân viên, vai trò và các trạm | cấp quyền đúng người | P2 |
| C17 | Mọi vai trò | đổi trạm đang làm việc mà không đăng nhập lại | một người làm ở nhiều trạm | P1 |
| C18 | Mọi vai trò | chỉnh cỡ chữ và chuyển giữa chế độ sáng và tối | dùng app thoải mái cả ngày | P1 |

## 5. Nguyên tắc bố cục rút ra

1. Khi mở app, người dùng vào trang "Hôm nay" và thấy hàng đợi, việc còn tồn và việc đến hạn. Số liệu tổng hợp nằm ở Báo cáo.
2. Khi mở hồ sơ, toàn bộ vùng làm việc dành cho người bệnh đó. Thanh định danh luôn cố định ở trên cùng và hiển thị trạng thái dị ứng.
3. Trong lúc khám, y sĩ vẫn thấy ai đang chờ tiếp theo và có thể bấm "Hoàn tất và gọi người kế tiếp".
4. Ô tìm kiếm nằm trên thanh trên cùng. Bấm `/` để tìm theo họ tên, số điện thoại, mã hồ sơ hoặc mã BHYT. Chọn kết quả để mở thẳng hồ sơ.
5. Người dùng nhập ngay tại chỗ trong biểu mẫu chia thành các mục ngắn. App tự lưu nháp để giữ nội dung khi đổi tab và yêu cầu xác nhận khi hoàn tất ca.
6. Cảnh báo dị ứng hiện ngay lúc y sĩ chọn thuốc.
7. Với dữ liệu nhận từ nơi khác, app luôn hiện nhãn nguồn, độ mới của dữ liệu và trạng thái đồng ý.
8. Chỉ dùng bảng cho danh sách bệnh nhân, nhật ký và báo cáo. Hàng đợi dùng thẻ có nút thao tác, lịch sử dùng dòng thời gian. Các phần còn lại dùng biểu mẫu và khối thông tin ngắn.
9. Mỗi màn hình dành cho một việc chính. Các việc phụ nằm ở cột bên.

## 6. Kiến trúc thông tin của Clinic

```
Thanh bên trái
  [Trạm đang làm việc  v]
  HÔM NAY
    Hôm nay            (hàng đợi, tồn đọng, việc đến hạn)   <- trang mở đầu
    Tiếp đón           (tìm hoặc đăng ký, nhận số)
  NGƯỜI BỆNH
    Bệnh nhân          (danh sách, tìm kiếm)
    Tiêm chủng         (đến hạn, quá hạn, ghi mũi tiêm)
    Chuyển tuyến       (phiếu đã gửi và trạng thái)
  QUẢN LÝ
    Báo cáo
    Nhật ký Junctura
    Trạm và nhân viên
  [Tên, vai trò, menu người dùng]

Thanh trên cùng:   [Ô tìm nhanh  /]            [Thông báo]  [Menu người dùng]

Hồ sơ người bệnh (mở từ bất kỳ đâu):
  Thanh định danh cố định: tên, mã, tuổi, dị ứng, nút "Hoàn tất ca"
  Tab: Tóm tắt | Khám | Thuốc | Tiêm chủng | Chuyển tuyến | Lịch sử
  Cột bên phải: Cảnh báo | Ca đang khám (số thứ tự, thời gian chờ) | Hàng đợi (3 người kế tiếp)
```

### Màn hình "Hôm nay"

```
Tiêu đề: Hôm nay, 11/11 · Trạm Hoà Mỹ                  [Đăng ký người bệnh]
Dải số ngắn trên một dòng: 24 lượt · 5 đang chờ · 2 chờ quá 30 phút

Cột chính                                   Cột phải
  Đang chờ khám (5)   [Gọi người tiếp theo]   Cần xử lý
    thẻ: số, tên, tuổi, ưu tiên, chờ bao lâu    - 2 người dị ứng nặng đang chờ
  Đang khám (1)                                 - 3 mũi tiêm đến hạn hôm nay
    thẻ có nút "Mở hồ sơ"                       - 1 phiếu chuyển tuyến chưa phản hồi
  Hoàn tất hôm nay (12)  (thu gọn)             Hoạt động gần đây (dòng thời gian)
```

Bốn ô số liệu lớn sẽ chiếm chỗ của các thao tác chính. Gom số liệu vào một dải ngắn.

### Hồ sơ người bệnh

- **Tóm tắt** hiển thị dị ứng, bệnh nền, thuốc đang dùng, lượt khám gần nhất và mũi tiêm đến hạn. Nếu bật tính năng AI, tab này có thêm ô tóm tắt.
- **Khám** có biểu mẫu chia theo mục (lý do khám, sinh hiệu, chẩn đoán, xử trí). App tự lưu nháp. Khi khám xong, y sĩ bấm "Hoàn tất ca".
- **Thuốc** liệt kê thuốc đang dùng và cho phép kê thuốc mới. Cảnh báo dị ứng hiện ngay trên dòng thuốc liên quan.
- **Tiêm chủng** hiển thị lịch tiêm theo tuổi, đánh dấu mũi quá hạn và cho phép ghi mũi đã tiêm.
- **Chuyển tuyến** liệt kê các phiếu của người bệnh và cho phép tạo phiếu mới.
- **Lịch sử** hiển thị mọi lượt khám, tiêm và chuyển tuyến theo dòng thời gian, kèm nguồn của từng mục.

## 7. Dùng lại cho các app khác

Các app dùng chung thanh bên, thanh trên, ô tìm nhanh, menu người dùng và tiêu đề trang. Vùng làm việc có cột bên. Nội dung tùy theo công việc của từng app.

| App | Trang mở đầu | Khác biệt về bố cục |
| --- | --- | --- |
| Hospital | Hàng đợi tiếp nhận theo mức khẩn | Bước tiếp nhận (nhập mã phiếu) và nhánh cấp cứu có luồng riêng, với dải "Truy cập cấp cứu" |
| MyHealth | Tổng quan về những ai đang xem dữ liệu của tôi | App chủ yếu dùng trên điện thoại, với thanh điều hướng ở dưới, chữ lớn và mỗi màn hình dành cho một việc |
| Pharmacy | Xác minh đơn | Người phát thuốc nhập mã vào ô giữa màn hình và thấy ngay kết quả "hợp lệ hay không" trước khi phát thuốc. |
| Insurance | Hàng yêu cầu xác minh | App chỉ hiện kết quả có hoặc không, kèm lý do. Dữ liệu y tế chi tiết được ẩn. |

## 8. Cách kiểm tra bố cục

- Đếm thao tác. Đăng ký một người vào hàng đợi tối đa 3 thao tác, gọi người tiếp theo mất 1 thao tác và mở hồ sơ từ ô tìm mất tối đa 2 thao tác.
- Thử dùng bàn phím. Bấm `/` để tìm, dùng phím mũi tên để di chuyển trong kết quả và bấm Enter để mở. Dùng Tab để đến từng nút và kiểm tra vòng focus.
- Đổi tab hoặc mở hồ sơ người khác rồi quay lại. Kiểm tra phần đang nhập vẫn còn nguyên.
- Kiểm tra bố cục ở 1280 px trên máy tính, 768 px trên máy tính bảng và 390 px trên điện thoại. Bố cục vẫn phải giữ được khi bật cỡ chữ lớn (19 px).
- Kiểm tra mỗi màn hình có đủ trạng thái trống, đang tải, lỗi và không đủ quyền.
