<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Hướng dẫn thiết kế Junctura Health

Clinic, Bệnh viện A, Bệnh viện B, MyHealth, Pharmacy và Insurance dùng chung hướng dẫn thiết kế này. Khi chuyển giữa các app, người dùng vẫn nhận ra cùng một hệ thống. Mỗi màn hình phải trình bày dữ liệu y tế sao cho người dùng hiểu đúng.

Xem tính năng từng app trong [`APPS.md`](APPS.md) và phần phân tích người dùng, bố cục màn hình trong [`UX.md`](UX.md). Thư viện `@junctura/health-ui` cung cấp các thành phần dùng chung được xây dựng theo những tài liệu này.

## 1. Ranh giới ba tầng

- **Tầng 1 (`junctura-dxos`)** không xử lý nghiệp vụ y tế. Tầng này cung cấp định danh, đồng thuận, năng lực, vé gọi, bản ghi, lưu trữ, workflow, nhật ký và Console quản trị.
- **Tầng 2 (`junctura-workspace`)** là app dùng chung, không gắn với ngành cụ thể. Workspace đọc gói ngành đã cài để lấy loại hồ sơ, biểu mẫu, quy trình và nhãn. Nhân viên các đơn vị dùng Workspace để xử lý hồ sơ liên thông, còn cơ quan điều phối dùng để theo dõi. Workspace không lưu dữ liệu riêng. Bản ghi, tệp và quy trình nằm ở Tầng 1.
- **Tầng 3** xử lý nghiệp vụ y tế. Repo này chứa gói Y tế `junctura-health` và sáu ứng dụng Clinic, Bệnh viện A, Bệnh viện B, MyHealth, Pharmacy, Insurance. Tầng này gồm hợp đồng năng lực, gói ngành (pack, schemas, BPMN), thư viện `@junctura/health-ui`, dữ liệu mẫu, môi trường demo và màn hình y tế của từng app. Mỗi app dùng `@junctura/server-client` để lưu bản ghi nghiệp vụ của mình ở Tầng 1 qua `/v2/data`. Các app không dùng SQLite, không ghi tệp dữ liệu và không dùng volume dữ liệu. Mỗi app gọi thẳng Tầng 1 bằng định danh riêng, không gọi nhau qua trung gian. Với mỗi lần gọi, Tầng 1 kiểm tra đồng thuận, cấp vé dùng một lần và ghi nhật ký truy cập.
- Không thêm giao diện y tế vào Console. Console tự nhận thông tin khi các app đăng ký ứng dụng, năng lực và grant qua API của Junctura.

## 2. Người dùng và bối cảnh

| Ứng dụng | Người dùng | Thiết bị và môi trường | Nhu cầu chính | Hệ quả thiết kế |
| --- | --- | --- | --- | --- |
| Clinic | Y sĩ, điều dưỡng trạm xã | Máy tính dùng chung, mạng chậm, nhiều người bệnh trong ngày | Tìm người bệnh trong vài giây, ghi lượt khám nhanh, thấy ngay dị ứng | Tìm kiếm toàn cục, form ngắn, phím tắt, dị ứng luôn nằm trong thanh định danh |
| Hospital | Bác sĩ, nhân viên tiếp nhận | Máy tính để bàn, phải ra quyết định lâm sàng dưới áp lực thời gian | Xác định đúng người bệnh, biết dữ liệu từ đâu và mới đến đâu, xin truy cập cấp cứu khi bị chặn | Thanh định danh cố định, nhãn nguồn và độ mới trên mọi dữ liệu nhận từ nơi khác, yêu cầu lý do khi truy cập cấp cứu |
| MyHealth | Người bệnh và người nhà, nhiều người lớn tuổi | Chủ yếu dùng điện thoại, ít quen công nghệ | Biết mình đã đồng ý điều gì, ai đã xem dữ liệu và dễ thu hồi đồng thuận | Chữ lớn, câu chữ đời thường, thao tác rõ ràng, bố cục một cột trên điện thoại |
| Pharmacy | Dược sĩ | Thao tác nhanh tại quầy thuốc, đôi khi dùng máy tính bảng | Kiểm tra tính hợp lệ, hạn và tình trạng phát của đơn, đồng thời xem người bệnh có dị ứng không | Kết quả xác minh dễ hiểu ngay khi nhìn, nút to, ít nhập liệu |
| Insurance | Giám định viên | Máy tính, xử lý nhiều hồ sơ liên tiếp | Đối chiếu nhanh, ghi quyết định có lý do | Bảng dày thông tin, duyệt bằng bàn phím, chỉ nhận câu trả lời có/không |
| Workspace (Tầng 2) | Nhân viên cơ sở, Sở Y tế | Máy tính để bàn | Xử lý hồ sơ liên thông, theo dõi hồ sơ đang chờ ở đâu | Lấy nhãn và biểu mẫu từ gói Y tế. Chỉ hiển thị nội dung bệnh án trong hồ sơ điều phối |
| Console (Tầng 1) | Quản trị hệ thống | Máy tính | Quản lý ứng dụng, grant, kiểm toán | Các app trên lấy giao diện Console hiện có làm chuẩn |

## 3. Nguyên tắc

1. Nếu cách trình bày đẹp mắt có thể khiến người dùng hiểu sai dữ liệu y tế, hãy chọn cách giúp họ hiểu đúng.
2. Khi người dùng mở hồ sơ, app luôn hiện thông tin định danh. Màn hình hồ sơ chỉ hiển thị dữ liệu của người bệnh đó.
3. Với dữ liệu nhận qua Junctura, app luôn ghi "Từ <cơ sở> · cập nhật <ngày>". Dùng nhãn khác cho dữ liệu nhập tại chỗ để người dùng dễ phân biệt.
4. Mỗi lần người dùng xem dữ liệu của người khác, app nêu rõ mục đích và hiện trạng thái đồng thuận ngay cạnh dữ liệu.
5. Người dùng phải làm được các việc lặp lại hàng chục lần mỗi ngày, như tìm người bệnh và ghi lượt khám, bằng bàn phím trong tối đa ba bước.
6. Mọi trạng thái đều có biểu tượng và chữ để người dùng nhận biết mà không cần dựa vào màu.
7. Viết tiếng Việt tự nhiên và dùng cùng một từ cho mỗi khái niệm ở mọi app.
8. Các app lấy màu, font, khoảng cách và kiểu nút từ thư viện dùng chung.

## 4. Quy tắc an toàn hiển thị

Mọi app hiển thị dữ liệu người bệnh đều phải áp dụng các quy tắc sau.

### 4.1. Thanh định danh người bệnh

- App hiện thanh định danh trong hồ sơ của một người bệnh và ẩn thanh này ở danh sách nhiều người.
- Đặt thanh ở đầu vùng nội dung, rộng hết vùng đó. Khi người dùng cuộn, thanh vẫn nằm trên cùng và không bị che.
- Thanh hiển thị lần lượt **họ và tên**, **năm sinh (tuổi)**, **giới** và **mã người bệnh**. Mỗi mục đều có nhãn.
- Nếu tên dài, cho tên xuống dòng để hiển thị đầy đủ. Không dùng dấu "…" để cắt tên.
- Nếu thiếu giá trị, ghi "Chưa rõ" ngay sau nhãn. Không dùng "-" hay "?".
- Người dùng có thể thu gọn phần thông tin liên hệ và ghi chú. Trạng thái dị ứng luôn nằm trên thanh chính.

### 4.2. Bốn trạng thái dị ứng

App hiển thị đúng một trong bốn trạng thái dị ứng và luôn phân biệt "chưa ghi nhận" với "không có".

| Nhãn | Khi nào dùng |
| --- | --- |
| **Có dị ứng đã ghi nhận** | Hồ sơ có ít nhất một dị ứng. Liệt kê chất gây dị ứng, mức độ, phản ứng và ngày cập nhật |
| **Không có dị ứng đã biết** | Nhân viên y tế đã xác nhận người bệnh không có dị ứng đã biết |
| **Chưa ghi nhận dị ứng** | Hồ sơ chưa có dữ liệu dị ứng |
| **Không xem được dị ứng** | Không có đồng thuận, không có quyền hoặc mất kết nối tới nơi giữ dữ liệu |

Dị ứng mức nặng luôn nổi bật hơn các mức khác, kể cả khi thu gọn.

### 4.3. Cảnh báo

| Mức | Ý nghĩa | Hành vi |
| --- | --- | --- |
| Nghiêm trọng | Có thể gây hại ngay (ví dụ kê thuốc trùng dị ứng nặng) | Chặn thao tác, buộc xác nhận có lý do, đọc được bằng trình đọc màn hình (`role="alert"`) |
| Cảnh báo | Cần chú ý trước khi tiếp tục | Hiện nổi bật, không chặn |
| Lưu ý | Thông tin nên biết | Hiện trong dòng, không chiếm chú ý |
| Thông tin | Trạng thái hệ thống | Hiện nhẹ |

- Mỗi mức có màu, biểu tượng và chữ. Người dùng vẫn phải phân biệt được các mức khi giao diện hiển thị đen trắng.
- Các app dùng cùng biểu tượng và câu chữ cho cùng một cảnh báo.
- Cảnh báo không được nhấp nháy. Chỉ cảnh báo việc quan trọng để người dùng không bỏ qua vì thấy quá nhiều cảnh báo.
- App dựa vào dữ liệu đã ghi nhận để đưa ra cảnh báo, ví dụ khi thuốc trùng với chất đã ghi nhận gây dị ứng. Cảnh báo không đưa ra gợi ý điều trị.

### 4.4. Dữ liệu từ nơi khác

- Nhãn nguồn có dạng "Từ Trạm Y tế Hòa Khánh Bắc · cập nhật 28/10/2026".
- Nếu dữ liệu cũ hơn ngưỡng của loại đó, app hiện thêm lưu ý "Dữ liệu có thể đã cũ". Ngưỡng đề xuất là 12 tháng với dị ứng và 3 tháng với thuốc đang dùng.
- Khi thiếu đồng thuận, app hiện "Chưa có đồng thuận" và cho biết người dùng có thể làm gì tiếp. Trạng thái này phải phân biệt được với trường hợp dữ liệu rỗng.

### 4.5. Truy cập cấp cứu

- Chỉ các năng lực cho phép truy cập cấp cứu mới có luồng này (tóm tắt trước khám, danh sách dị ứng).
- Người dùng phải nhập lý do và xác nhận qua hai bước. App hiện thông báo "Lần truy cập này sẽ được người bệnh và đơn vị quản lý xem lại".
- Trong lúc người dùng xem dữ liệu qua quyền truy cập cấp cứu, app hiển thị dải màu cố định ở đầu màn hình với dòng "Truy cập cấp cứu · lý do: …".

### 4.6. Hành động không hoàn tác

Khi người dùng thu hồi đồng thuận, huỷ đơn hoặc gửi phiếu chuyển tuyến, app mở hộp xác nhận và nói rõ điều gì sẽ xảy ra, ví dụ "Bệnh viện sẽ không xem được tiền sử của bạn nữa". Đặt tên nút theo hành động, ví dụ "Thu hồi đồng thuận". Không dùng "OK".

### 4.7. Định dạng

- Hiển thị ngày theo `dd/mm/yyyy` và giờ theo định dạng 24 giờ, dùng múi giờ Việt Nam. Hiển thị số theo `vi-VN` (1.234,5).
- Mã định danh (`CT-…`, `DT-…`, `HS-…`) dùng font đơn cách và có nút sao chép.

## 5. Nhận diện thị giác

Các app lấy nhận diện từ Junctura Console (`junctura-dxos`, `console/src/index.css` và `docs/CONSOLE.md`) để giao diện ở cả ba tầng nhất quán. Khi Console đổi nhận diện, các app cập nhật theo.

| Token | Giá trị sáng | Dùng cho |
| --- | --- | --- |
| Stone Ink | `#172F3D` | Chữ chính, cấu trúc tối |
| Junctura Blue | `#176B80` | Màu tương tác chính (nút, liên kết, focus) |
| Mediterranean Teal | `#18877A` | Thành công, trạng thái tốt |
| Warm Sandstone | `#C58B62` | Điểm nhấn phụ (không dùng làm màu chữ) |
| Nền ứng dụng | `#F4F6F6` | Nền trang |
| Bề mặt | `#FFFFFF` | Thẻ, bảng |
| Viền | `#DCE3E5` | Đường viền |
| Cảnh báo | `#8A5F1B` (nền `#FBF4EE`) | Mức cảnh báo, lưu ý |
| Lỗi | `#B4453F` (nền `#F8E9E8`) | Mức nghiêm trọng, lỗi |
| Thông tin | `#176B80` (nền `#E5F0F3`) | Thông tin |

- Để đạt WCAG 2.2 AA, thư viện `@junctura/health-ui` dùng một số màu đậm hơn Console. Màu cảnh báo là `#8A5F1B`, chữ báo thành công là `#136B61`, chữ gợi ý là `#647379` và viền ô nhập là `#73868D`. Test `ui/tests/contrast.test.ts` kiểm tra từng cặp màu ở cả chế độ sáng và tối.
- Chế độ tối dùng bộ giá trị tương ứng của Console (`.dark`). Người dùng có thể chọn chế độ và thiết bị lưu lựa chọn đó.
- Dùng Inter cho giao diện và JetBrains Mono cho mã, định danh. Cỡ chữ gốc là 17,5 px. Người dùng có thể chọn 16 / 17,5 / 19 px. MyHealth mặc định dùng cỡ lớn.
- Dùng bán kính bo góc 4 / 8 / 12 / 16 px và bóng nhẹ. Khoảng cách là bội số của 4 px.
- Mỗi app có tên, mô tả và biểu tượng riêng. Các biểu tượng dùng cùng bộ nét. Dùng chung màu tương tác và tránh gán màu riêng cho từng app vì người dùng có thể nhầm với mức cảnh báo.
- Dùng công cụ để kiểm tra độ tương phản của từng cặp màu chữ và nền trước khi dùng. Không dùng Sandstone làm màu chữ trên nền sáng. Tài liệu Console ghi rõ phần kiểm định WCAG chưa đầy đủ, nên nhóm dự án kiểm tra lại ở thư viện dùng chung.

## 6. Bố cục

- **Trang giới thiệu (landing)** xuất hiện trước khi đăng nhập. Trang nêu tên, vai trò và cách app kết nối với Junctura. Nêu ba lợi ích chính phù hợp với nhóm người dùng của app, đặt nút "Đăng nhập với Junctura" và dẫn tới tài liệu, mã nguồn. Bố cục theo trang giới thiệu của Console Tầng 1. Hero dùng hình minh hoạ giả lập, không có dữ liệu thật. Sau hero là các phần lợi ích, cách hoạt động, đối tượng sử dụng, bảo mật, hỏi đáp, lời kêu gọi hành động và footer. Nút "Đăng nhập" dẫn tới thẻ đăng nhập (`SignInPage`) rồi mới chuyển sang trang đăng nhập Junctura.
- **Đăng nhập** qua Junctura (OpenID Connect, PKCE). Sau khi đăng nhập, app đưa người dùng về đúng trang đang mở.
- **Không gian làm việc** gồm đầu trang, thanh điều hướng và vùng nội dung. Đầu trang có logo app, mục chọn cơ sở (nếu có), tìm kiếm toàn cục, cỡ chữ, chế độ sáng/tối và tài khoản. Thanh điều hướng nằm bên cạnh trên máy tính và ở dưới trên điện thoại với MyHealth. Mỗi tab có tiêu đề, thao tác chính và bộ lọc ở vị trí cố định.
- Mỗi màn hình xử lý đủ bốn trạng thái. Khi đang tải, dùng khung chờ và tránh để biểu tượng tải quay vô tận. Khi dữ liệu rỗng, chỉ rõ bước tiếp theo. Khi có lỗi, nêu nguyên nhân và cách thử lại, đồng thời giữ kín chi tiết kỹ thuật. Khi người dùng thiếu quyền, cho biết ai có thể cấp quyền.
- Trên điện thoại, dùng bố cục một cột. Vùng chạm trong MyHealth có kích thước tối thiểu 44 px.

## 7. Truy cập (WCAG 2.2 mức AA)

- Độ tương phản của chữ phải ≥ 4,5:1 và của thành phần giao diện phải ≥ 3:1. Vùng chạm tối thiểu 24×24 px (44 px ở MyHealth).
- Người dùng phải thao tác được hoàn toàn bằng bàn phím. Luôn hiển thị vòng focus và đặt thứ tự Tab theo thứ tự hiển thị.
- Mỗi ô nhập phải có nhãn riêng. Gắn thông báo lỗi với ô tương ứng để trình đọc màn hình đọc được. Dùng vùng `aria-live` cho thông báo tạm thời.
- Đặt `lang="vi"` và hỗ trợ `prefers-reduced-motion`. Khi phóng to 200%, người dùng vẫn xem được toàn bộ nội dung.
- Cung cấp dấu hiệu nhận biết ngoài màu sắc.

Nhóm dự án tự kiểm tra và ghi kết quả. Kết quả tự kiểm tra không có giá trị chứng nhận.

## 8. Nội dung tiếng Việt

| Dùng | Không dùng |
| --- | --- |
| người bệnh | bệnh nhân, khách |
| đồng thuận | consent, cho phép chung chung |
| chuyển tuyến | refer |
| tóm tắt trước khám | pre-visit summary |
| truy cập cấp cứu | emergency access |
| nhật ký truy cập | log, audit |
| trạm y tế | clinic (trong chữ hiển thị) |

- Viết câu ngắn, dùng động từ rõ nghĩa và nói trực tiếp với người dùng, ví dụ "Bạn đã đồng ý cho Bệnh viện xem tiền sử đến 12/01/2027".
- Thông báo lỗi có ba phần. Nêu chuyện gì đã xảy ra, lý do (nếu biết) và việc người dùng có thể làm tiếp.
- Tránh chữ viết tắt lạ. Có thể dùng BHYT và CCCD khi người dùng trong ngành đã quen với chúng.
- Luôn dùng dữ liệu y khoa giả trong ví dụ và trên màn hình demo. Ghi rõ điều này ở chân trang bản demo.

## 9. Thành phần dùng chung (`@junctura/health-ui`)

| Thành phần | Mô tả |
| --- | --- |
| `AppShell` | Thanh bên nổi (thẻ bo góc) có nhóm điều hướng và chọn trạm, thanh trên có breadcrumb, tìm nhanh (`/`), thông báo và nút sáng/tối, menu tài khoản (cỡ chữ, đăng xuất), thanh dưới trên điện thoại |
| `LandingPage`, `SignInPage`, `PreviewFrame`, `PublicControls` | Trang giới thiệu đầy đủ như console Tầng 1 (thanh trên dính, hero kèm hình app, lợi ích, cách hoạt động, dành cho ai, bảo mật, hỏi đáp, kêu gọi, footer) và thẻ đăng nhập giữa trang |
| `PatientBanner` | Thanh định danh (mục 4.1) |
| `AllergyStatus` | Bốn trạng thái dị ứng (mục 4.2) |
| `AlertBanner`, `InlineNotice` | Bốn mức cảnh báo (mục 4.3) |
| `SourceBadge`, `StaleNotice` | Nguồn và độ mới của dữ liệu (mục 4.4) |
| `ConsentBadge` | Trạng thái đồng thuận kèm mục đích và hạn |
| `EmergencyBar`, `EmergencyDialog` | Truy cập cấp cứu (mục 4.5) |
| `ConfirmDialog` | Hành động không hoàn tác (mục 4.6) |
| `Button`, `Badge`, `Card`, `Tabs`, `DataTable`, `FormField` | Thành phần nền |
| `PageHeader`, `WorkspaceLayout`, `Section`, `FormSection`, `StatStrip`, `SegmentedControl` | Bố cục màn hình: tiêu đề, cột chính + cột bên, khối nội dung không viền, biểu mẫu chia mục (xem `UX.md`) |
| `QueueList`, `ActionList` | Hàng đợi dạng hành động; việc cần xử lý |
| `CommandSearch`, `Popover` | Tìm nhanh toàn cục; menu nổi có bàn phím |
| `IdChip` | Mã định danh đơn cách có nút sao chép |
| `Timeline` | Lượt khám, nhật ký truy cập |
| `StatCard`, `Chart` | Chỉ số và biểu đồ theo bảng màu Console |
| `EmptyState`, `ErrorState`, `Skeleton`, `Toast` | Trạng thái và thông báo |
| `TextSizeSelector`, `ThemeToggle`, `LocaleText` | Cỡ chữ, sáng/tối, định dạng ngày số |
| `AiSummaryPanel` | Khung hiển thị tóm tắt do AI tạo (xem `APPS.md`, mục AI) |

## 10. Tham khảo

Nhóm dự án chỉ tham khảo nguyên tắc thiết kế. Không sao chép mã, biểu tượng hay nhãn hiệu của bên thứ ba.

- NHS, Common User Interface hướng dẫn về thanh định danh và bốn trạng thái dị ứng, cũng như cách dùng hình, màu và chữ nhất quán trong cảnh báo. [Patient Banner](https://pacharanero.github.io/nhs-cui/patient-identification-and-information-entry-and-display/patben) và [Alert symbol design](https://pacharanero.github.io/nhs-cui/consistent-navigation/alertsymbdes).
- NHS Service Manual, [Service standard 16: make your service clinically safe](https://service-manual.nhs.uk/service-standard/16-make-your-service-clinically-safe).
- NIST, [NISTIR 7804-1: Technical Evaluation, Testing, and Validation of the Usability of EHR](https://www.nist.gov/document/nistir7804-1werb100615pdf).
- W3C, [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
- Với Junctura Console, xem mục 1 của `docs/CONSOLE.md` và tệp `console/src/index.css` trong `junctura-dxos`.

## 11. Giới hạn

Đây là hướng dẫn thiết kế của một dự án mã nguồn mở. Hướng dẫn này không phải thiết bị y tế và không thay thế đánh giá rủi ro lâm sàng. Người làm lâm sàng chưa kiểm định hướng dẫn này. Dự án chỉ dùng dữ liệu giả lập.
