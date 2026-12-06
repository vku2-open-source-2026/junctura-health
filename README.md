<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Junctura Health

**Junctura Health cung cấp gói nghiệp vụ và dữ liệu giả lập để đội triển khai chạy thử chuyển tuyến, xác minh đơn thuốc và đối chiếu chi phí giữa các cơ sở y tế.**

[Bắt đầu nhanh](#bắt-đầu-nhanh) · [Tài liệu](#tài-liệu) · [Tổ chức Junctura](https://github.com/vku2-open-source-2026)

## Tổng quan

Khi người bệnh chuyển từ trạm y tế lên bệnh viện, bên tiếp nhận cần tìm đúng phiếu và thông tin lâm sàng. Nhà thuốc cần xác minh đơn trước khi phát, còn bảo hiểm cần đối chiếu khoản chi. Health chuẩn hóa dữ liệu mà mỗi bên có thể yêu cầu và nhận theo mục đích sử dụng.

Repo tập hợp gói ngành Y tế, hợp đồng trao đổi dữ liệu, giao diện dùng chung và bộ chạy thử. Năm ứng dụng có repo riêng. [`suite.json`](suite.json) ghim phiên bản của cả bộ.

Báo cáo nghiệm thu hiện còn các bước cấp đồng thuận và gọi liên ứng dụng cần chạy lại với mã ứng dụng, PKI, C4A và quyền gọi phù hợp. [Kết quả nghiệm thu](docs/SUITE-ACCEPTANCE.md#kết-quả)

| Ai dùng | Làm được gì |
| --- | --- |
| Y sĩ trạm y tế | Quản lý hồ sơ, lượt khám, tiêm chủng và lập phiếu chuyển tuyến trong [Clinic](https://github.com/vku2-open-source-2026/junctura-clinic). |
| Bác sĩ bệnh viện | Tiếp nhận chuyển tuyến, kiểm tra dị ứng và yêu cầu truy cập cấp cứu trong [Hospital](https://github.com/vku2-open-source-2026/junctura-hospital). |
| Người bệnh | Cấp hoặc thu hồi đồng thuận và xem lịch sử truy cập trong [MyHealth](https://github.com/vku2-open-source-2026/junctura-myhealth). |
| Dược sĩ | Xác minh đơn thuốc và kiểm tra dị ứng trước khi phát trong [Pharmacy](https://github.com/vku2-open-source-2026/junctura-pharmacy). |
| Giám định viên bảo hiểm | Đối chiếu khoản chi theo kết quả khớp hoặc lệch trong [Insurance](https://github.com/vku2-open-source-2026/junctura-insurance). |

### Vị trí trong Junctura

Health tích hợp các thành phần Tầng 3. Workspace nạp gói Health để hiển thị hồ sơ và biểu mẫu. Năm ứng dụng dùng hợp đồng, lược đồ và giao diện của Health để làm việc với Core.

| Tầng | Gọi tới | Được gọi bởi |
| --- | --- | --- |
| Tầng 1 · [DX-OS (Core)](https://github.com/vku2-open-source-2026/junctura-dxos) | Nhà cung cấp năng lực ở Tầng 3 | Workspace và năm ứng dụng |
| Tầng 2 · [Workspace](https://github.com/vku2-open-source-2026/junctura-workspace) | Core | Trình duyệt người dùng |
| Tầng 3 · Health và năm ứng dụng | Core, qua năm ứng dụng và công cụ demo | Trình duyệt người dùng và Core, qua năm ứng dụng |

## Xem nhanh

Ảnh chụp từ bản demo, dữ liệu là dữ liệu giả lập.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/preview-1.png" alt="Năm ứng dụng trên một nền tảng"><br><sub><b>Năm ứng dụng trên một nền tảng</b></sub></td>
  </tr>
</table>

## Điểm nổi bật

- Gói Y tế cung cấp vai trò, đơn vị mẫu, biểu mẫu và quy trình BPMN để Workspace xử lý hồ sơ chuyển tuyến, thanh toán. [Gói Workspace](pack/README.md)
- Sáu hợp đồng năng lực quy định bên gọi, bên cung cấp, mục đích và dữ liệu trao đổi. [Hợp đồng năng lực](contracts/README.md)
- Thư viện React dùng chung cung cấp thành phần giao diện và trạng thái hiển thị dữ liệu lâm sàng như dị ứng. [Thư viện giao diện](ui/README.md)
- Bộ sinh tạo hồ sơ cho 50 người bệnh giả lập và tái tạo cùng kết quả với cùng seed. Công cụ demo đăng ký ứng dụng và cấu hình quyền gọi. [Dữ liệu mẫu](seed/README.md) · [Demo](demo/README.md)

## Kiến trúc

```mermaid
flowchart TB
  subgraph T3["Tầng 3 · Y tế"]
    Health["Health"]
    Apps["Clinic · Hospital · MyHealth · Pharmacy · Insurance"]
    Health -->|Hợp đồng, lược đồ và giao diện| Apps
  end
  Workspace["Tầng 2 · Workspace"]
  Core["Tầng 1 · DX-OS"]
  Health -->|Gói Y tế| Workspace
  Workspace -->|Hồ sơ liên thông| Core
  Apps -->|Dữ liệu và năng lực| Core
```

Compose dựng Workspace và năm ứng dụng trên một DX-OS chạy riêng. Core quản lý định danh, bản ghi, tệp, quy trình và nhật ký. Mỗi ứng dụng dùng định danh riêng khi ghi dữ liệu và gọi năng lực qua Core.

**Chuyển tuyến.** Người bệnh cấp đồng thuận trong MyHealth, y sĩ lập phiếu tại Clinic, rồi bác sĩ tra phiếu tại Hospital. Qua Core, Hospital yêu cầu tóm tắt từ Clinic để xác nhận thông tin và tiếp nhận người bệnh. [Luồng chuyển tuyến](docs/SUITE.md#luồng-chuyển-tuyến-để-demo)

Workspace phân việc theo vai trò và đơn vị. Core kiểm tra quyền và đồng thuận theo mục đích, cấp vé dùng một lần và kiểm tra lại khi đổi vé.
Truy cập cấp cứu cần lý do và có hậu kiểm. Core ghi nhật ký lượt truy cập. Hợp đồng giới hạn dữ liệu trả về. [API và phân quyền](docs/API.md) · [Chính sách bảo mật](SECURITY.md)

Công nghệ chính gồm Node.js 24, JavaScript ESM, JSON, React 19, TypeScript, Vite, Tailwind CSS, BPMN 2.0 và Docker Compose.

## Bắt đầu nhanh

**Yêu cầu.** Git và [Node.js 24](.node-version). Để mở giao diện Suite, cần thêm các checkout đã ghim, DX-OS đang chạy và Docker Compose có mạng host. [Chuẩn bị Suite](docs/SUITE.md#chuẩn-bị)

1. Lấy mã và chạy bộ kiểm thử Health. Các bài đối chiếu với repo khác cần checkout và phụ thuộc tương ứng. [Điều kiện kiểm thử](docs/TESTING.md)

   ```bash
   git clone https://github.com/vku2-open-source-2026/junctura-health.git
   cd junctura-health
   npm test
   ```

   Bộ kiểm thử in kết quả cho hợp đồng, pack, dữ liệu mẫu và các thành phần của repo.

2. Khi DX-OS đã sẵn sàng, tạo cấu hình demo và nạp bản ghi mẫu vào Core.

   ```bash
   npm run demo:setup
   npm run demo:seed
   ```

   Cấu hình xuất hiện trong `.junctura/demo/`. Sau đó [chuẩn bị sáu tệp môi trường](docs/SUITE.md#tệp-môi-trường-riêng) và [chạy lệnh dựng Suite](docs/SUITE.md#lệnh) để mở Workspace và năm ứng dụng.

## Cấu trúc thư mục

```text
├── compose.suite.yaml  Cấu hình dựng Workspace và năm ứng dụng
├── suite.json          Phiên bản ghim của cả bộ
├── contracts/         Hợp đồng năng lực và ví dụ dữ liệu
├── pack/              Gói ngành Y tế cho Workspace
├── schemas/           Lược đồ bản ghi của Core
├── workflows/         Quy trình BPMN dùng chung
├── seed/              Bộ sinh và dữ liệu giả lập
├── demo/              Cấu hình và nạp bản ghi mẫu
├── ui/                Thành phần giao diện dùng chung
├── scripts/           Kiểm tra repo và nghiệm thu Suite
├── tests/             Kiểm thử cấp repo
└── docs/              Hướng dẫn và tài liệu thiết kế
```

## Tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| [Cấu hình](docs/CONFIGURATION.md) · [Suite](docs/SUITE.md) · [Demo](demo/README.md) | Biến môi trường, phiên bản, cổng, cách dựng và chạy chuyển tuyến. |
| [API và phân quyền](docs/API.md) · [Hợp đồng](contracts/README.md) · [Lược đồ](schemas/README.md) · [BPMN](workflows/README.md) | Giao diện tích hợp, dữ liệu và quy trình. |
| [Kiểm thử](docs/TESTING.md) · [Nghiệm thu Suite](docs/SUITE-ACCEPTANCE.md) · [Kiểm tra bản phát hành](docs/VERIFY-RELEASE.md) | Lệnh kiểm, bằng chứng liên thông và kiểm từ archive. |
| [Ứng dụng Y tế](docs/APPS.md) · [Thêm ứng dụng](docs/new-app.md) · [Thiết kế](docs/DESIGN.md) · [Trải nghiệm người dùng](docs/UX.md) | Vai trò, dữ liệu, quy tắc hiển thị và cách tích hợp Tầng 3. |
| [Trang giới thiệu](site/README.md) · [Cổng Health cũ](portal/README.md) · [Lịch sử thay đổi](CHANGELOG.md) | Trang tĩnh, cổng tham chiếu và các bản phát hành. |
| [DX-OS](https://github.com/vku2-open-source-2026/junctura-dxos#readme) · [Runbook Workspace](https://github.com/vku2-open-source-2026/junctura-workspace/blob/main/docs/RUNBOOK.md) | Vận hành Core và kích hoạt gói ngành trong Workspace. |

## Đóng góp

Gửi lỗi hoặc đề xuất qua [Issues](https://github.com/vku2-open-source-2026/junctura-health/issues).
Xem [CONTRIBUTING.md](CONTRIBUTING.md) và [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) trước khi gửi Pull Request.
Báo lỗ hổng theo [SECURITY.md](SECURITY.md).

## Giấy phép

[Apache-2.0](LICENSE) · [NOTICE](NOTICE)
