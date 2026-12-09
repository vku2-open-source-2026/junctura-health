<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Nhật ký thay đổi

Trang này ghi lại mọi thay đổi đáng chú ý của Junctura Health. Định dạng tuân theo
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), còn cách đánh số phiên bản tuân theo
[Semantic Versioning](https://semver.org/).

## Unreleased

- `@junctura/health-contracts` 3.2.0: `referral-summary` and `transfer-summary` 3.1.0 carry the patient's name, gender and birth year, ongoing conditions with onset dates, the diagnosis reference and the treatment already given.
- Restore the seed layout the apps read: legacy-format files and `accounts.json` in `seed/data`, FHIR samples in `seed/fhir`.

- Project FHIR payload schemas to the Core manifest profile in `@junctura/health-contracts` 3.1.0 while retaining full FHIR validation in applications and CI.
- Add Hospital B to demo setup and document direct referrals, hospital transfers, and FHIR R4 data.

- **Breaking:** `@junctura/health-contracts` 3.0.0 uses FHIR R4 text for medications, allergies, and diagnoses, with local drug IDs and registry groups for allergy matching.
- Nâng thời hạn gọi năng lực lên 8 giây.
- Bổ sung vào hướng dẫn bắt đầu nhanh cách thiết lập Directory và các lệnh build giao diện.

## 0.6.0

- Dùng chung số phiên bản của Junctura Suite khi phát hành thành phần này.
- Đưa đầy đủ thông báo giấy phép của các thư viện phụ thuộc phía trình duyệt và phông chữ vào bản build. Kiểm tra các thông báo này trong image dùng để chạy ứng dụng.
- Ghi công thuật toán `sfc32` thuộc phạm vi công cộng. Dùng danh mục chẩn đoán giả lập dùng chung cho các ca mẫu.
- Gắn bệnh nhân demo với các định danh chủ thể đã xác minh. Cấp ID ứng dụng cho các container Hospital và MyHealth để có thể tra cứu chuyển tuyến và xem lịch sử truy cập khi cài bằng Suite.

## 0.3.0

- Cố định phiên bản Suite dùng để nộp, hướng dẫn cách kiểm tra mà không cần Git và giữ thông báo OFL trong bản build của cổng thông tin cũ.

- Thêm `check:hygiene` vào CI. Bước này từ chối danh tính của bot hoặc công cụ, dòng ghi đồng tác giả và nội dung ghi công trong commit và nội dung pull request. Xóa thư mục kỹ năng thiết kế và các tham chiếu đến thư mục này.

- Đặt URL gốc cho từng web client. Khi có `--domain`, dùng origin công khai của client để trang từ chối truy cập của Keycloak có thể dẫn người dùng về ứng dụng.
### Thêm mới

- Thêm kịch bản demo Health theo vai trò và kiểm tra kết quả xác minh mẫu trước khi thu thập mã demo.
- Thêm các đơn vị và nhóm nhân viên nhà thuốc, bảo hiểm vào gói Health 0.2.0.
- Thêm `ProvenanceLink` và `provenanceHref` vào `@junctura/health-ui` để truy vết nguồn gốc bản ghi.
- `site/` là trang giới thiệu tĩnh tại `health.junctura.studio`, có liên kết đến năm ứng dụng Tầng 3, Junctura Workspace và Junctura.

### Sửa lỗi

- Xử lý đúng đường dẫn demo trên Windows. Dùng cùng một tenant mặc định khi thiết lập và nạp dữ liệu mẫu.
- Căn chỉnh cấu hình đăng nhập qua trình duyệt và API của Workspace theo client demo đã được cấp.
- Viết hướng dẫn bàn giao ca chuyển tuyến qua DX-OS và thiết lập quy trình Hospital.
- Cập nhật phiên bản DX-OS và Workspace được cố định trong Suite.
- Sắp xếp văn bản trong bảng theo thứ tự tiếng Việt. Chờ người dùng ngừng nhập rồi mới tìm kiếm nhanh, đồng thời xử lý kết quả đã cũ và lỗi.
- Giữ tên bệnh nhân và thông tin dị ứng luôn hiển thị khi cuộn nội dung bên dưới thanh cảnh báo khẩn cấp trong `@junctura/health-ui`.
- Khi thiết lập demo, triển khai Hospital trong `benh-vien-a` và cấp vai trò `editor` cho nhân viên Hospital thuộc đơn vị đó trong danh bạ và có trong dữ liệu mẫu.
- Cấu hình phạm vi đơn vị tùy chọn của Hospital trong Keycloak. Dùng token giới hạn theo đơn vị để nạp bản ghi mẫu vào Hospital.
- Khi thiết lập demo, thêm backend client của từng ứng dụng vào danh sách đối tượng nhận token của web client tương ứng. Nhờ vậy, các lời gọi được ủy quyền chấp nhận phiên đăng nhập qua trình duyệt.
- Nạp đơn thuốc demo có thể xác minh vào Hospital và in mã để dùng trong Pharmacy.
- Tạo mã yêu cầu thanh toán ổn định, có thể xác minh, từ Hospital để dùng trong bản demo Insurance và ví dụ hợp đồng.

## 0.2.0 - 2026-12-01

Yêu cầu Junctura DX-OS 0.3.0 và Junctura Workspace 0.1.0. Cố định Clinic, Hospital, Pharmacy, Insurance và MyHealth ở phiên bản 0.2.1.

- **`@junctura/health-contracts` 1.1.1** nhập tĩnh danh sách năng lực. Mô-đun chạy được cả trong bundle cho trình duyệt lẫn trong Node mà không cần `node:fs`.

### Thay đổi

- **Manifest của Suite**. Cập nhật image container của năm ứng dụng lên 0.2.1 trong `suite.json` và `docs/SUITE.md`. Dữ liệu vẫn lưu trên DX-OS.

### Thêm mới

- **Kiểm thử nghiệm thu bộ ứng dụng Tầng 3** (`scripts/suite-acceptance.sh`, `scripts/suite-acceptance.mjs`, `docs/SUITE-ACCEPTANCE.md`). Khởi động DX-OS trong một worktree `jx-*` biệt lập. Tạo nhóm tenant và tài khoản vận hành. Build Workspace kèm gói Health và năm ứng dụng trên các cổng loopback có thể cấu hình (mặc định là 5280–5285). Lưu các tệp môi trường được tạo trong `.junctura/suite/<run>/` với quyền 0600. Chạy kịch bản API Clinic/Hospital/Pharmacy/Insurance/MyHealth và nêu rõ lý do cho từng kết quả PASS/FAIL/SKIP. Trong kịch bản, bệnh nhân xác nhận đồng ý trên Core trước khi gọi các năng lực. Tạo lại Clinic và MyHealth để đọc lại dữ liệu. Ghi bằng chứng đã lọc và tạo trang kết quả.
- **Bộ Junctura Suite 2026.12** (`suite.json`, `schemas/suite.schema.json`, `compose.suite.yaml`, `docs/SUITE.md`). Một manifest cố định các phiên bản tương thích của DX-OS, Workspace, gói Health và năm ứng dụng. Một tệp Compose build Workspace kèm gói Health và năm ứng dụng để kết nối với DX-OS đang chạy riêng. Các dịch vụ dùng cổng loopback và mỗi dịch vụ có tệp môi trường riêng. Không lưu thông tin bí mật trong kho mã.
- **Gói nghiệp vụ y tế cho Junctura Workspace** (`pack/`). Gói `health` dùng thực tế (định dạng v1) có hai quy trình bàn giao. Với `chuyentuyen`, Trạm Y tế chuyển ca, còn Bệnh viện tiếp nhận, điều trị và trả kết quả. Các mức độ khẩn cấp khớp với `muc-uu-tien` trên cổng thông tin. Với `thanhtoan`, Bệnh viện đề xuất khoản chi, còn Sở Y tế phê duyệt, từ chối hoặc yêu cầu bổ sung. Gói có ba đơn vị mẫu giả lập (Sở Y tế Tỉnh X, Bệnh viện X, Trạm Y tế xã Y) và các định nghĩa BPMN 2.0 tương ứng. Bộ máy DX-OS triển khai được các định nghĩa BPMN này. `pack.json` và `process/@id` dùng chung khóa quy trình ngắn gọn. Trình đọc yêu cầu hai giá trị trùng nhau và chính sách Tầng 1 chỉ chấp nhận `^[a-z][a-z0-9_]{2,63}$`. Mỗi userTask có `flowable:candidateGroups` gắn với vai trò của bước tương ứng trong manifest (`y-ta`, `bac-si`, `tai-chinh`, `lanh-dao`). Mỗi bước có nhiều quyết định rẽ nhánh tại `exclusiveGateway` theo ID quyết định (`${decision == '…'}`). `reject` kết thúc bản ghi mà không phê duyệt, `request-info` quay lại bước trước, còn `approve`/`forward` chuyển sang bước tiếp theo theo tài liệu. Các ID `recordType` công khai giữ dấu gạch nối (`chuyen-tuyen`, `thanh-toan`). `pack/README.md` đối chiếu khóa của gói với khóa BPMN và hợp đồng năng lực y tế hiện có khi chúng mô tả cùng một quy trình nghiệp vụ (`chuyentuyen` ↔ `junctura_chuyen_tuyen` / `referral-summary`). `thanhtoan` là quy trình mới, chỉ chung nghiệp vụ chi phí với `claim-verify`. Giữ nguyên các định nghĩa hiện có trong `workflows/`, hành vi của cổng thông tin và các hợp đồng demo.
- **Kiểm tra gói trong CI theo bản Workspace được hỗ trợ và chính sách của bộ máy thực thi**. CI lấy `junctura-workspace` tại commit cố định `73171dae8d50031a6d52c8dde7cfcd82bebb68ef` và cài các thư viện trình đọc theo phiên bản đã cố định ở commit đó (`ajv`, `saxes`). Sau đó, `npm test` dùng chính `readPack()` và các schema theo bản nháp 2020-12 của commit này để kiểm tra `pack/`. Bước kiểm tra xác nhận manifest đầy đủ, cây đơn vị giả lập hợp lệ và userTask khớp với bước tương ứng. Bước này cũng kiểm tra đường đi và khả năng đi tới từng quyết định khai báo trong BPMN, rồi chạy cả hai định nghĩa qua `validateDefinition(includeTasks: true)` của bản DX-OS đã cố định trong bản sao `junctura-dxos`. Không sao chép mã từ các trình kiểm tra. Nếu thiếu bản sao mã nguồn, bài kiểm thử được bỏ qua. Nếu đã đặt `JUNCTURA_*_DIR` mà không có bản sao tương ứng, bài kiểm thử báo lỗi rõ ràng.
- **Kiểm tra Health UI tương thích với bản RC của `@junctura/ui`**. `ui-compat/` thể hiện cấu trúc đích của `@junctura/health-ui` sau khi tách giao diện dùng chung. Gói này xuất lại API dùng chung từ `@junctura/ui` cùng các thành phần riêng của Health (`PatientBanner`, nhãn dị ứng và đồng ý, truy cập khẩn cấp, `QueueList`/`ActionList`, `AiSummaryPanel`). Gói cũng tạo `HealthFrame` bằng cách bọc `PatientBanner` của Health trong `AppShell` của bản RC. `scripts/check-ui-compat.mjs` (`npm run check:ui-compat`) build bản RC từ commit cố định `73171dae8d50031a6d52c8dde7cfcd82bebb68ef`. Script cài tệp tarball do `npm pack` tạo ra vào `ui-compat/` cạnh bản build của `@junctura/health-ui`. Đây chính là gói phát hành `0.1.0-rc`. Tại đó, script kiểm tra kiểu, kiểm thử kết xuất các thành phần xuất theo tên của cả phần dùng chung lẫn phần riêng của Health, rồi build thư viện. Các bản build thông thường không dùng RC. Chỉ bước kiểm tra cài `ui-compat/`, không tạo lockfile và không phát hành gói nào.

- **Bản nháp schema cho bản ghi** (`schemas/`). Mỗi bộ sưu tập có một nội dung yêu cầu `CollectionSchemaWrite` để đăng ký qua `PUT /v2/data-schemas/{collection}`. Tổng cộng có 27 bộ sưu tập cho ứng dụng danh mục y tế và năm ứng dụng y tế: các danh mục của ứng dụng quản lý danh mục y tế, chín bộ sưu tập `clinic_*`, năm bộ sưu tập `hospital_*_v1`, `dispensations`/`settings`/`stock-receipts` của Pharmacy, `insurance_claims`/`checks`/`decisions`/`settlements` của Insurance và `myhealth_profiles`. Schema chỉ dùng các từ khóa JSON Schema được phép. `schemas/README.md` ghi rõ tệp nguồn, khóa duy nhất, các trường được lập chỉ mục, các trường nhạy cảm và những vấn đề còn bỏ ngỏ của từng bộ sưu tập. Các giá trị có thể là null (`birthYear`) và các trường `executionId`/`endedAt` của bản ghi khẩn cấp được khai báo mà không có `type`. Ứng dụng vẫn xác thực các giá trị này. Schema của Pharmacy khớp với mã ghi dữ liệu hiện có trong kho Pharmacy. Bản ghi cấp phát hoặc từ chối cấp thuốc có `outcome`, `patient`, `items`, `allergyOverride`, `reason`, `pharmacist`, `at` và thêm `simulated` trong dữ liệu hoạt động mẫu. `patient` vẫn là trường tùy chọn vì các mục hoạt động giả lập không có trường này. Cấu hình có `lowStock`/`expiringDays`/`by`/`at`. Phiếu nhập kho có `name`/`strength`/`lot`/`quantity`/`expiresAt`/`receivedBy`. README nêu rõ phải gửi `If-Match` khi cập nhật yêu cầu khẩn cấp. `tests/schemas.test.mjs` kiểm tra các tệp khớp với dữ liệu mẫu và dữ liệu ví dụ, gồm dữ liệu kiểm thử `birthYear: null`, cả hai trạng thái của bản ghi khẩn cấp, các mục cấp phát, từ chối và giả lập của Pharmacy, mã ICD-10 có dấu chấm (danh mục vẫn không có khóa duy nhất) và các nhãn `sensitive` bắt buộc.
- **Thêm tenant demo thứ hai mà không ảnh hưởng tenant đầu tiên** (`demo:setup`, `demo:seed`). `--isolated --tenant demo` lưu thông tin xác thực của tenant thứ hai trong `.junctura/demo/<tenant>/` với quyền 0700 và thêm tiền tố vào tên đăng nhập của người dùng (`demo.bacsi.benhvien`). Keycloak cấp ID người dùng mới. Tệp `subjects.json` của tenant lưu ánh xạ từ định danh chủ thể trong dữ liệu mẫu sang ID mới. Bước nạp dữ liệu áp dụng ánh xạ qua `withSubjects()`. Backend client và máy chủ cung cấp dịch vụ có hậu tố theo tenant (`health-clinic-demo`, `clinic-demo.provider.internal`). Các tenant vẫn dùng chung web client PKCE công khai. Nếu không dùng cờ này, tên, đường dẫn và hành vi giữ nguyên. `demo:setup` chỉ đọc `JUNCTURA_TENANT` để phát hiện tệp `<app>.env` của tenant khác trong thư mục đích. Nếu phát hiện, lệnh dừng ngay trước khi ghi vào Keycloak hoặc cơ sở dữ liệu.

### Thay đổi

- **Tài liệu theo mô hình ba tầng**. Junctura Health ở Tầng 3, gồm gói nghiệp vụ y tế và năm ứng dụng. Junctura Workspace ở Tầng 2. `portal/` cũ được đánh dấu đã ngừng sử dụng. Tài liệu ghi rõ Tầng 3 chỉ lưu trữ qua `/v2/data` của DX-OS.
- **Kịch bản demo chạy được trên trình duyệt**. `demo/plan.mjs` xác định thư mục gốc từ URL mà không cần `node:path`/`node:url`. Nhờ vậy cổng thông tin cũ build được mà không cần mô-đun tích hợp sẵn của Node.
- Chuyển danh mục thuật ngữ dùng để nạp dữ liệu mẫu từ `seed/catalog.mjs` sang các tệp theo chủ đề trong `seed/catalog/`. Chuyển hai bệnh nhân trong kịch bản, An và Binh, sang `seed/scenario.mjs`. Dữ liệu sinh ra giữ nguyên từng byte. `seed/catalog.mjs` tiếp tục xuất lại các mục vì Hospital nhập tệp này khi chạy.
- **Cổng Junctura Health từng là giao diện đồ họa của Tầng 2**. Cổng đã ngừng sử dụng và được thay bằng Junctura Workspace. Đây từng là không gian y tế liên cơ sở do Sở Y tế điều phối, không phải cổng dành cho bệnh nhân. Các trang công khai giải thích ba tầng, hợp đồng dùng chung, quy trình và các cơ sở y tế. Sau khi đăng nhập, người dùng làm việc trong các không gian H-P-D-I. H gồm công việc hôm nay, thông báo của Sở Y tế và danh bạ liên cơ sở. P gồm hồ sơ liên cơ sở với biểu mẫu điều phối, các bước xử lý, ghi chú và bản quét tài liệu đính kèm qua API quy trình của Tầng 1. D cung cấp thông tin vận hành trực tiếp cho Sở Y tế, gồm các ca đang chờ theo từng cơ sở, thời gian xử lý, hoạt động trao đổi dữ liệu từ chuỗi nhật ký kiểm toán của Tầng 1, bản đồ dữ liệu của từng cơ sở không kèm nội dung, cùng việc chia sẻ dữ liệu và năng lực theo hợp đồng. I sẽ được triển khai sau. Backend nhỏ (`portal/server/`) đăng ký với Junctura dưới tên ứng dụng `junctura-health-portal` và lưu thông báo, ghi chú, tệp đính kèm dưới dạng bản ghi và đối tượng ở Tầng 1. Thông tin đồng ý của bệnh nhân và nhật ký truy cập chuyển sang MyHealth ở Tầng 3.
- `demo:setup` cấp cho mỗi tài khoản nhân viên quyền `audit.read` trên client `health-portal-web`. Cổng thông tin chỉ chuyển tiếp `/v1` và `/identity`, không chuyển tiếp bảng quản trị Keycloak.

## 0.1.0 - 2026-11-12

### Thay đổi

- **Hợp đồng năng lực 1.1.0** (`@junctura/health-contracts`). `allergy-list` và `pre-visit-summary` trả thêm `allergyState` (`recorded`, `none-known`, `not-recorded`) bên cạnh `allergies`. Bên cung cấp có thể báo rõ “chưa ghi nhận”, tránh trường hợp bên gọi hiểu danh sách trống là “không có dị ứng”. Cập nhật các ví dụ, dữ liệu mẫu được trích xuất và bài kiểm thử cho khớp. Bên cung cấp và bên gọi cùng chuyển lên 1.1.0 vì chưa có ứng dụng nào dùng 1.0.0.
- **`@junctura/health-ui` 0.3.0 đồng bộ giao diện với Junctura Console**. Dùng logo ô vuông chữ “J” của Junctura với màu theo giao diện. Thanh bên dạng thẻ nổi. Thanh trên cùng có đường dẫn phân cấp (các prop `breadcrumbs` và `status` của `AppShell`) và nút chọn giao diện dạng bo tròn. Vùng nội dung có lề rộng hơn (tối đa 80rem, lề 2rem). `PageHeader` có `badges`, tiêu đề đậm và đường phân cách. `StatStrip` dùng các thẻ có biểu tượng và gợi ý tùy chọn. `Section` có phần mô tả, tiêu đề `Card` viết hoa theo kiểu câu và mọi góc đều bo theo `rounded-lg`.
- **Thay đổi không tương thích ngược.** `LandingPage` nhận `benefits`, `steps`, `audiences`, `trust`, `faq`, `cta`, `hero`, `badge` và `footer: { links, note }` thay cho `values` và chân trang dạng văn bản. Mỗi phần chỉ hiển thị khi có dữ liệu tương ứng.

### Thêm mới

- **Hướng dẫn xây dựng ứng dụng Tầng 3 mới** (`docs/new-app.md`). Hướng dẫn nêu phần có thể dùng lại từ Junctura DX-OS và phần ứng dụng phải tự triển khai. Nội dung gồm biến môi trường và thông tin xác thực từ `demo:setup`, khung ứng dụng có thể sao chép từ Clinic, đăng nhập và kiểm tra vai trò, cách cung cấp và gọi năng lực bằng `@junctura/server-client` và `@junctura/health-contracts`, giao diện dùng chung, quy tắc quy trình và danh sách việc cần kiểm tra trước khi mở PR.
- **`@junctura/health-contracts` trên npm**. Tag `contracts-vX.Y.Z` kích hoạt quy trình phát hành kèm thông tin xác thực nguồn gốc, giống quy trình của thư viện UI. README của gói hợp đồng có thêm mục cài đặt. CI kiểm tra gói dự kiến phát hành có đủ mã, schema và tệp giấy phép.
- `LandingPage` theo bố cục Console, gồm thanh cố định khi cuộn có liên kết đến các mục, tiêu đề chính kèm ảnh ứng dụng, lợi ích, cách hoạt động, đối tượng sử dụng, thông tin tạo niềm tin, câu hỏi, lời kêu gọi hành động và chân trang. Thêm `PreviewFrame` để hiển thị ảnh ứng dụng, `SignInPage` với thẻ đặt giữa nền họa tiết, thông báo, tùy chọn cỡ chữ và giao diện, liên kết quay lại, cùng `PublicControls`.

- **Phân tích UX** (`docs/UX.md`). Ghi lại bối cảnh làm việc, người dùng, nhịp công việc trong ngày và 18 câu chuyện người dùng cho Clinic (P1/P2). Các nguyên tắc bố cục gồm mở thẳng vào việc cần làm, giữ thông tin bệnh nhân làm ngữ cảnh, luôn có sẵn hàng đợi, tìm nhanh toàn ứng dụng và lưu bản nháp để không mất dữ liệu. Tài liệu cũng trình bày kiến trúc thông tin, bố cục màn hình và cách bốn ứng dụng còn lại dùng lại bố cục chung.
- **AppShell v2 và các thành phần bố cục** (`@junctura/health-ui` 0.2.0). `AppShell` có điều hướng theo nhóm, nút đổi trạm, tìm nhanh (`/` hoặc Ctrl+K), thông báo và menu tài khoản (cỡ chữ, giao diện, đăng xuất). Trên điện thoại, thanh bên có thể thu gọn và thanh điều hướng nằm ở dưới. Thêm `CommandSearch`, `Popover`, `PageHeader`, `WorkspaceLayout` (cột chính và cột bên), `Section`, `FormSection`, `StatStrip`, `SegmentedControl`, `QueueList` (mỗi người trong hàng đợi có một dòng thao tác kèm thời gian chờ) và `ActionList`. Danh sách `nav` phẳng của 0.1 vẫn hoạt động. Ô đầu tiên của mỗi hàng `DataTable` nay có nút để người dùng bàn phím thao tác được.
- Bộ sưu tập xem trước có thêm các màn hình Clinic thực tế, gồm công việc hôm nay, danh sách bệnh nhân và hồ sơ bệnh nhân với phiếu khám cùng cảnh báo dị ứng ngay trong luồng thao tác. Có thể xem ở giao diện sáng, tối và độ rộng màn hình điện thoại.

- **Thư viện UI dùng chung** (`ui/`, `@junctura/health-ui` 0.1.0). Cung cấp các thành phần React cho cả năm ứng dụng dựa trên hướng dẫn thiết kế. Gồm khung ứng dụng, trang giới thiệu, thanh thông tin bệnh nhân, bốn trạng thái dị ứng, bốn mức cảnh báo, nhãn nguồn gốc/độ mới/đồng ý, truy cập khẩn cấp (nhập lý do và xác nhận hai bước), hộp thoại xác nhận, thẻ điều hướng, bảng có thể sắp xếp, trường biểu mẫu, dòng thời gian, thông báo nhanh và các trạng thái trống, lỗi, phân quyền và đang tải. Bảng AI chỉ dùng để tóm tắt, mặc định tắt và bắt buộc có nhãn “cần kiểm tra lại”. Dùng token Tailwind 4 từ Junctura Console và chỉnh màu chữ tối hơn để đáp ứng WCAG 2.2 AA. Kiểm tra độ tương phản của từng cặp màu ở cả giao diện sáng và tối. Có cỡ chữ 16 / 17.5 / 19 px, giao diện sáng và tối, kiểm thử khả năng tiếp cận bằng axe và bộ sưu tập xem trước (`npm run ui:preview`). Tag `ui-vX.Y.Z` kích hoạt phát hành lên npm kèm thông tin xác thực nguồn gốc. Phông chữ (Inter, JetBrains Mono) được cài dưới dạng gói phụ thuộc và không đóng kèm vào thư viện.
- **Hướng dẫn thiết kế và đặc tả ứng dụng** (`docs/DESIGN.md`, `docs/APPS.md`). Phân tích người dùng của năm ứng dụng và quy tắc hiển thị an toàn, gồm thanh thông tin bệnh nhân, bốn trạng thái dị ứng, các mức cảnh báo, nguồn gốc và độ mới của dữ liệu chia sẻ, cùng truy cập khẩn cấp. Tài liệu mô tả nhận diện đồng bộ với Junctura Console, quy tắc về khả năng tiếp cận và nội dung tiếng Việt, danh sách thành phần dùng chung, cũng như tính năng, thẻ điều hướng và dữ liệu của từng ứng dụng, kể cả phạm vi của tính năng tóm tắt bằng AI.
- **Môi trường demo** (`npm run demo:setup`, `demo/`). Dùng Gateway thực để chuẩn bị hệ thống
  Junctura DX-OS đang chạy cho kịch bản y tế. Tạo 55 tài khoản demo giữ nguyên
  định danh chủ thể trong dữ liệu mẫu và năm ứng dụng có client cho backend lẫn
  trình duyệt (PKCE). Công bố sáu năng lực theo hợp đồng và cấp bảy quyền truy cập.
  Chạy lại cho cùng kết quả. Chỉ ghi thông tin xác thực vào `.junctura/demo/`, thư mục
  được Git bỏ qua. `withSubjects()` ánh xạ lại định danh chủ thể trong dữ liệu mẫu nếu
  nhà cung cấp danh tính cấp định danh khác.
- **Dữ liệu bệnh nhân giả lập** (`seed/`). Bộ sinh cho kết quả xác định và không cần
  thư viện phụ thuộc (`npm run seed:generate`, `npm run seed:check`). Tạo 50 bệnh nhân
  Việt Nam với hồ sơ tại phòng khám, hồ sơ chuyển tuyến, đơn thuốc và hồ sơ yêu cầu
  thanh toán của bệnh viện, yêu cầu gửi đơn vị bảo hiểm và tài khoản demo có định danh
  chủ thể cố định (không có mật khẩu). Hai bệnh nhân chính An và Bình theo đúng kịch
  bản demo và khớp với các ví dụ hợp đồng. `rebase()` dịch toàn bộ mốc ngày theo ngày
  demo. `seed/views.mjs` ánh xạ bản ghi sang đầu ra của từng hợp đồng. Không dùng bộ
  dữ liệu hay công cụ bên ngoài.
- **Hợp đồng năng lực dùng chung** (`contracts/`, gói `@junctura/health-contracts`).
  Sáu năng lực (`pre-visit-summary`, `allergy-list`, `vaccination-history`,
  `referral-summary`, `prescription-verify`, `claim-verify`) có schema đầu vào và
  đầu ra, bên cung cấp và các bên sử dụng, mục đích được phép và truy cập khẩn cấp.
  `buildManifest()` tạo manifest Junctura theo ID ứng dụng đã đăng ký của bên cung cấp.
  `validateValue()` và `checkContext()` giúp hai bên áp dụng cùng quy tắc.
  Mỗi năng lực có ví dụ hợp lệ. CI kiểm tra manifest bằng trình xác thực của
  Junctura (v0.1.0).
- Hạ tầng ban đầu của kho mã gồm `LICENSE` và `NOTICE` cho Apache-2.0, siêu dữ liệu
  REUSE 3.3, bước kiểm tra dòng SPDX (`npm run check`), CI, mẫu issue và pull request,
  cùng hướng dẫn đóng góp.

### Sửa lỗi

- **Dữ liệu giả lập.** Hai bệnh nhân (P0004, P0043) có ngày tiêm chủng trước khi sinh. Bộ sinh nay dừng một loạt mũi tiêm ngay khi gặp mũi đầu tiên ngoài khoảng từ năm sinh của bệnh nhân đến ngày tham chiếu. Chỉ hai hồ sơ đó thay đổi. Danh tính, định danh chủ thể và mọi giá trị khác giữ nguyên. Bài kiểm thử nay xác nhận không có lượt khám, bệnh mạn tính hoặc mũi tiêm nào có ngày trước năm sinh, không có mũi tiêm nào mang ngày trong tương lai và các mũi được đánh số theo thứ tự.
