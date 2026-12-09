<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Kiến trúc

Junctura Health là gói ngành Y tế ở Tầng 3. Repo này không chạy dịch vụ nào. Repo giữ phần định nghĩa mà các tầng khác cần: hợp đồng năng lực, gói cho Workspace, lược đồ bản ghi, thư viện giao diện, dữ liệu mẫu và công cụ dựng demo. Sáu ứng dụng Y tế nằm ở repo riêng và dùng các định nghĩa này.
Tính năng từng ứng dụng nằm trong [APPS.md](APPS.md). Quy tắc thiết kế và an toàn hiển thị nằm trong [DESIGN.md](DESIGN.md). Cách dựng cả bộ nằm trong [SUITE.md](SUITE.md).
Hợp đồng nền của Tầng 1 nằm trong [CORE_API.md](https://github.com/vku2-open-source-2026/junctura-dxos/blob/main/docs/CORE_API.md) và [CAPABILITIES.md](https://github.com/vku2-open-source-2026/junctura-dxos/blob/main/docs/CAPABILITIES.md). [Mô hình ba tầng](https://github.com/vku2-open-source-2026/junctura-dxos/blob/main/docs/TIER_MODEL.md) mô tả luật gọi giữa các tầng.

<p align="center">
  <a href="images/architecture.svg"><img src="images/architecture.svg" alt="Kiến trúc Tầng 3 Junctura Health: các ứng dụng gọi thẳng Tầng 1, gói ngành Y tế gồm hợp đồng, pack, lược đồ và thư viện giao diện, pack được cài vào Workspace" width="100%"></a>
</p>

## Vị trí của Tầng 3

| Tầng | Vai trò | Repo |
| --- | --- | --- |
| Tầng 1 | Nền tảng headless: định danh, đồng thuận, vé gọi, bản ghi, quy trình, kiểm toán | [junctura-dxos](https://github.com/vku2-open-source-2026/junctura-dxos) |
| Tầng 2 | Không gian làm việc dùng chung, trung lập ngành, đọc gói ngành | [junctura-workspace](https://github.com/vku2-open-source-2026/junctura-workspace) |
| **Tầng 3** | **Nghiệp vụ Y tế: gói ngành và sáu ứng dụng** | **repo này** và các repo ứng dụng |

Tầng 3 là nơi duy nhất được dùng từ vựng y tế. Tầng 1 và Tầng 2 không chứa tên ngành, tên ứng dụng hay quy tắc y tế. Khi bỏ Tầng 3, hai tầng dưới vẫn chạy.

## Nguyên tắc thiết kế

1. **Hợp đồng là nguồn duy nhất.** Mỗi năng lực có một định nghĩa trong `contracts/`. Bên cung cấp và bên gọi cùng dùng định nghĩa này nên không lệch nhau.
2. **Đồng thuận trước, dữ liệu sau.** Mọi năng lực đều nói về một người bệnh. Người bệnh đi qua `context.dataSubject`, không nằm trong `input`. Tầng 1 kiểm tra đồng thuận của người đó trước khi cấp vé.
3. **Dữ liệu tối thiểu.** Bên cung cấp chỉ trả phần hợp đồng cho phép. Bảo hiểm chỉ nhận câu trả lời có/không, không nhận hồ sơ.
4. **Không lưu trữ cục bộ.** Ứng dụng lưu bản ghi nghiệp vụ ở Tầng 1 qua `/v2/data` bằng `@junctura/server-client`. Ứng dụng không dùng SQLite, không ghi tệp dữ liệu và không dùng volume dữ liệu.
5. **Không gọi thẳng nhau.** Mỗi ứng dụng dùng định danh riêng để gọi Tầng 1. Hai ứng dụng trao đổi dữ liệu qua vé dùng một lần của Tầng 1, không gọi trực tiếp và không đọc cơ sở dữ liệu của nhau.
6. **An toàn hiển thị.** Dị ứng trống luôn hiện "chưa ghi nhận", không bao giờ hiện "không dị ứng". Dữ liệu từ nơi khác luôn ghi nguồn và ngày cập nhật. Truy cập cấp cứu bắt buộc có lý do và bị rà soát sau. Xem [DESIGN.md](DESIGN.md#4-quy-tắc-an-toàn-hiển-thị).

## Các thành phần của repo

| Thư mục | Nội dung | Ai dùng |
| --- | --- | --- |
| `contracts/` | Tám hợp đồng năng lực, phát hành trên npm với tên `@junctura/health-contracts` | Các ứng dụng và công cụ dựng demo |
| `pack/` | Gói ngành `health` cho Workspace: nhóm, loại đơn vị, loại hồ sơ, biểu mẫu, bước xử lý, đơn vị mẫu, hai BPMN (`chuyentuyen`, `thanhtoan`) | Workspace (cài vào Tầng 1) |
| `workflows/` | Ba BPMN dùng chung: chuyển tuyến, xác minh đơn thuốc, xác minh chi phí | Tầng 1 qua `WORKFLOW_DEFINITIONS_DIR` hoặc qua Workspace |
| `schemas/` | 27 lược đồ collection cho `PUT /v2/data-schemas/{collection}`, chia theo `clinic`, `hospital`, `insurance`, `myhealth`, `pharmacy`, `registry` | Các ứng dụng đăng ký lược đồ ở Tầng 1 |
| `ui/` | Thư viện React `@junctura/health-ui`: thanh định danh, cảnh báo dị ứng, truy cập cấp cứu, bảng, hàng chờ, dòng thời gian | Các ứng dụng |
| `seed/` | Bộ sinh dữ liệu mẫu: 50 người bệnh giả lập ở Đà Nẵng. Cùng seed cho cùng kết quả | Công cụ demo và kiểm thử |
| `demo/` | `demo:setup` và `demo:seed` dựng tài khoản, ứng dụng, năng lực và quyền trên Tầng 1 | Người vận hành |
| `site/` | Trang giới thiệu tĩnh tại `health.junctura.studio` | Người xem |
| `suite.json` | Bảng phiên bản của Junctura Suite (Core, Workspace, Health, các thành phần đã phát hành) | Kiểm thử và phát hành |

Các định nghĩa chảy theo ba đường:

- **Qua npm.** Các ứng dụng cài `@junctura/health-contracts` và `@junctura/health-ui`.
- **Qua cài đặt.** Người vận hành cài `pack/` vào Workspace. Workspace tạo nhóm và loại đơn vị trong Directory, rồi đưa BPMN xuống Tầng 1.
- **Qua đăng ký.** Mỗi ứng dụng đăng ký lược đồ của mình ở Tầng 1. Công cụ `demo:setup` đăng ký ứng dụng, công bố năng lực theo cơ sở cung cấp và cấp quyền gọi.

## Sơ đồ triển khai khi chạy

Repo này không có container của riêng nó. Khi dựng cả bộ, tám thành phần chạy cạnh nhau:

| Thành phần | Cổng cục bộ | Tầng |
| --- | --- | --- |
| Cổng API Junctura DX-OS và Console | `:8080`, `:3000` | 1 |
| Junctura Workspace (dùng gói Y tế) | `:5180` | 2 |
| Clinic | `:5181` | 3 |
| Bệnh viện A | `:5182` | 3 |
| Bệnh viện B | `:5186` (API `:5196`) | 3 |
| MyHealth | `:5183` | 3 |
| Pharmacy | `:5184` | 3 |
| Insurance | `:5185` | 3 |

```mermaid
flowchart LR
  Patient["Người bệnh"] --> MH["MyHealth"]
  Staff["Nhân viên cơ sở"] --> Apps["Clinic · Bệnh viện A · Bệnh viện B<br/>Pharmacy · Insurance"]
  Staff --> WS["Workspace<br/>(gói Y tế)"]
  MH --> GW["Cổng API<br/>Tầng 1"]
  Apps --> GW
  WS --> GW
  Pack["pack/"] -.->|"cài"| WS
  Contracts["contracts/ · ui/"] -.->|"npm"| MH
  Contracts -.->|"npm"| Apps
  GW --> Core["Junctura Core<br/>đồng thuận · bản ghi · quy trình · kiểm toán"]
  Core -.->|"HTTPS :8443 · vé một lần"| Apps
```

Clinic và Bệnh viện A mở địa chỉ HTTPS riêng trên cổng 8443, Bệnh viện B dùng cổng 8447, mỗi địa chỉ có chứng chỉ TLS để Tầng 1 gọi ngược vào khi ứng dụng khác xin năng lực. Các ứng dụng Health hiện không gọi API Workspace. Mỗi ứng dụng có client backend riêng để gọi Tầng 1 và client web (PKCE) cho người dùng. Workspace dùng tên đăng ký cũ `junctura-health-portal`. Tên này được giữ để các tệp `.env.suite.workspace` đã tạo vẫn dùng được.

## Hợp đồng năng lực

| Năng lực | Bên cung cấp | Bên gọi | Mục đích | Cấp cứu |
| --- | --- | --- | --- | --- |
| `referral-summary` | Clinic | Bệnh viện A và B | Tiếp nhận chuyển tuyến | Không |
| `allergy-list` | Clinic | Bệnh viện A, B và Pharmacy | Điều trị hoặc phát thuốc | Có |
| `transfer-summary` | Bệnh viện chuyển đi | Bệnh viện còn lại | Tiếp nhận chuyển viện | Không |
| `prescription-verify` | Bệnh viện kê đơn | Pharmacy | Xác minh trước khi phát | Không |
| `prescription-dispensed` | Bệnh viện kê đơn | Pharmacy | Báo đã phát thuốc | Không |
| `pre-visit-summary` | Clinic | Bệnh viện A | Điều trị | Có |
| `vaccination-history` | Clinic | Bệnh viện A | Điều trị | Không |
| `claim-verify` | Bệnh viện A | Insurance | Giám định chi phí | Không |

Năm năng lực đầu dùng FHIR R4 với tập resource và trường chọn lọc. Insurance, MyHealth, `claim-verify`, `health-record-view`, `pre-visit-summary` và tiêm chủng chưa dùng FHIR.

## Chuyển tuyến, chuyển viện và phát thuốc

- **A.** Clinic mở phiếu đến A. A xin tóm tắt và dị ứng qua Tầng 1, chọn **Nhận** rồi kê đơn. Pharmacy xác minh với A và xin dị ứng từ Clinic bằng hai vé.
- **A'.** Clinic mở phiếu đến B. B nhận hồ sơ từ Clinic qua Tầng 1 với đồng thuận riêng cho B và tiếp nhận người bệnh.
- **B.** Clinic mở phiếu đến A. A chọn **Chuyển viện**, chọn B và ghi lý do. Tầng 1 giữ cùng một ca rồi giao lại bước tiếp nhận cho B. B đọc hồ sơ từ A, xin dị ứng từ Clinic rồi kê đơn. Luồng đảo chiều khi nơi nhận đầu tiên là B và nơi điều trị là A.

Mỗi lần phát thuốc được ghi ở Tầng 1 và báo về bệnh viện kê đơn. Cả bốn cơ sở có đồng thuận riêng. Sở Y tế theo dõi thời gian và nhật ký toàn chuỗi tại Workspace. Xem [trình tự thao tác](../demo/README.md#ba-biến-thể-chuyển-tuyến) và [cách kiểm dữ liệu](FHIR.md).

## Một lần chia sẻ dữ liệu diễn ra thế nào

```mermaid
sequenceDiagram
  participant MH as MyHealth (người bệnh)
  participant H as Bệnh viện nhận (bên gọi)
  participant J as Junctura (Tầng 1)
  participant C as Clinic (bên cung cấp)
  MH->>J: Cấp đồng thuận (mục đích, thời hạn)
  H->>J: Xin vé gọi năng lực allergy-list
  J->>J: Kiểm tra đồng thuận, ghi nhật ký chuỗi băm
  J->>C: Chuyển lời gọi kèm vé dùng một lần
  C->>J: Đổi vé, kiểm tra mục đích và người bệnh
  C-->>J: Dữ liệu tối thiểu theo hợp đồng
  J-->>H: Kết quả
  MH->>J: Thu hồi đồng thuận
  H->>J: Gọi lại → bị từ chối
```

Khi truy cập cấp cứu, bệnh viện ghi lý do và Tầng 1 đánh dấu lượt gọi để rà soát sau. Người bệnh xem được ai đã truy cập và có thể đánh dấu lượt truy cập lạ trong MyHealth.

## Gói ngành cho Workspace

`pack/pack.json` theo [đặc tả gói v1 của Workspace](https://github.com/vku2-open-source-2026/junctura-workspace/blob/main/docs/PACK_FORMAT.md). Gói `health@0.3.0` khai báo:

- sáu nhóm xử lý: `y-ta`, `bac-si`, `tai-chinh`, `lanh-dao`, `duoc-si`, `giam-dinh`;
- năm loại đơn vị: `so-y-te`, `benh-vien`, `tram-y-te`, `nha-thuoc`, `bao-hiem`;
- hai loại hồ sơ `chuyen-tuyen` và `thanh-toan`, mỗi loại có biểu mẫu mở, bước xử lý, quyết định và hạn;
- hai quy trình `chuyentuyen` và `thanhtoan` kèm BPMN. Bước nào gắn nhóm nào do `flowable:candidateGroups` quy định.

Đơn vị trong `units.json` đều là dữ liệu tổng hợp, không phải đơn vị thật. Mã quy trình của gói là khóa gọn không dấu gạch vì Workspace yêu cầu `process/@id` trùng `id` trong `pack.json` và chính sách của Tầng 1 chỉ nhận khóa `^[a-z][a-z0-9_]{2,63}$`. Mọi BPMN phải qua chính sách nghiêm của Tầng 1: một process, không script, không biểu thức tùy ý, điều kiện chỉ so sánh một biến với một hằng số. Xem [pack/README.md](../pack/README.md) và [workflows/README.md](../workflows/README.md).

## Lược đồ bản ghi

`schemas/` giữ phần thân yêu cầu cho `PUT /v2/data-schemas/{collection}` của Tầng 1 (`schema`, `indexed`, `uniqueKey`, `searchable`, `sensitive`). Mọi trường định danh hoặc y tế của người đều nằm trong `sensitive`. Chỉ trường cần lọc hoặc sắp xếp mới được đánh chỉ mục, và không đánh chỉ mục văn bản tự do. `uniqueKey` chỉ đặt khi nguồn dữ liệu đã định nghĩa mã khóa khớp `^[A-Za-z0-9_-]{1,128}$`. Xem [schemas/README.md](../schemas/README.md).

## Hợp đồng nền tảng

- Ứng dụng truy cập Tầng 1 chỉ qua API hoặc `@junctura/server-client`. Ứng dụng không truy cập cơ sở dữ liệu của Tầng 1 hay của ứng dụng khác.
- Ứng dụng không dùng API quản trị của Tầng 1. Quy trình liên đơn vị đi qua Workspace.
- Ứng dụng dùng API Workspace cho hồ sơ, việc, bảng tin, danh bạ và tài liệu đơn vị thay vì tự dựng lại.
- Không thêm giao diện y tế vào Console. Console tự nhận thông tin khi ứng dụng đăng ký ứng dụng, năng lực và quyền qua API.
- Hợp đồng, lược đồ, BPMN và gói là các thành phần có phiên bản. Đổi hợp đồng làm mất tương thích cần đánh giá tác động đến mọi bên gọi.
- `npm run check` và `npm test` kiểm tra hợp đồng, lược đồ, BPMN (bằng bản sao chính sách của Tầng 1), gói (bằng bộ đọc của Workspace đã ghim) và bảng phiên bản `suite.json`.

## Quyết định chính

- Gói ngành, hợp đồng và thư viện giao diện nằm chung một repo để đổi cùng nhau và phát hành cùng phiên bản Suite.
- Mỗi hợp đồng chỉ có một định nghĩa. Ví dụ và dữ liệu mẫu dùng mã `DEMO-` trong trường chuỗi hiện có.
- Mỗi phiên bản manifest đã công bố là bất biến. Tầng 1 tính digest từ toàn bộ manifest, kể cả phần mô tả và thời hạn gọi.
- Mỗi ứng dụng gọi thẳng Tầng 1 bằng định danh riêng, không qua trạm trung gian chung.
- Dữ liệu mẫu hoàn toàn giả lập và xác định theo seed, không chứa thông tin người thật.
- Phát hành đồng bộ: các thành phần của Suite cùng một phiên bản. Xem [SUITE.md](SUITE.md#phát-hành-đồng-bộ).

## Hạn chế

- Luồng chuyển tuyến đầy đủ cần bật PKI và `C4A_ENABLED` ở Tầng 1. Hai tùy chọn này mặc định tắt.
- Đăng ký ứng dụng của Workspace vẫn mang tên cũ `junctura-health-portal`, dù sản phẩm đã đổi tên thành Junctura Workspace.
- Core chưa trả quan hệ đơn vị cha–con, nên chưa có quy trình cấp trên gửi xuống nhiều đơn vị cấp dưới.
- Bảo hiểm chỉ xác minh chi phí bằng câu trả lời có/không. Gói chưa có quy trình giám định chi tiết ngoài `thanhtoan`.
- Phần trợ lý AI tóm tắt chỉ mang tính hỗ trợ và không thay quyết định lâm sàng. Xem phạm vi trong [APPS.md](APPS.md#8-ai-tóm-tắt).
- Nghiệm thu luồng nhiều ứng dụng trên stack thật chạy theo [SUITE-ACCEPTANCE.md](SUITE-ACCEPTANCE.md), không nằm trong `npm test`.
