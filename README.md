<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Junctura Health

**Gói ngành Y tế và bộ tích hợp mẫu cho Junctura DX-OS.** Repo này định nghĩa loại hồ sơ, biểu mẫu, quy trình và hợp đồng chia sẻ dữ liệu để trạm y tế, bệnh viện, nhà thuốc và bảo hiểm phối hợp mà không đọc thẳng kho dữ liệu của nhau.

[Khám phá bản demo](https://health.junctura.studio/) · [Dựng cả bộ](docs/SUITE.md) · [Bản phát hành](https://github.com/vku2-open-source-2026/junctura-health/releases) · [Báo lỗi](https://github.com/vku2-open-source-2026/junctura-health/issues)

> Bản demo dùng dữ liệu giả lập. Không nhập dữ liệu người thật.

## Repo này nằm ở đâu?

| Tầng | Thành phần | Trách nhiệm |
| --- | --- | --- |
| 1 | [Junctura DX-OS](https://github.com/vku2-open-source-2026/junctura-dxos) | Định danh, xác thực ứng dụng, cấp quyền và đồng thuận, bản ghi, tệp, workflow và nhật ký. |
| 2 | [Junctura Workspace](https://github.com/vku2-open-source-2026/junctura-workspace) | Không gian tác nghiệp dùng chung. Người dùng nhận việc và xử lý hồ sơ; biểu mẫu và vai trò đến từ gói ngành. |
| 3 | **Junctura Health và các ứng dụng chuyên môn** | Repo này chứa gói Y tế, lược đồ dữ liệu, hợp đồng, giao diện dùng chung và dữ liệu mẫu. Các ứng dụng chuyên môn phát hành ở repo riêng. |

| Ứng dụng | Bản web | Việc chính |
| --- | --- | --- |
| [Clinic](https://github.com/vku2-open-source-2026/junctura-clinic) | [Trạm y tế](https://clinic.junctura.studio/) | Tiếp đón, khám, tiêm chủng, lập phiếu chuyển tuyến. |
| [Hospital](https://github.com/vku2-open-source-2026/junctura-hospital) | [Bệnh viện](https://hospital.junctura.studio/) | Tiếp nhận chuyển tuyến, khám, kê đơn và ghi nhận chi phí. |
| [Pharmacy](https://github.com/vku2-open-source-2026/junctura-pharmacy) | [Nhà thuốc](https://pharmacy.junctura.studio/) | Xác minh đơn và kiểm tra cảnh báo dị ứng trước khi phát. |
| [Insurance](https://github.com/vku2-open-source-2026/junctura-insurance) | [Bảo hiểm](https://insurance.junctura.studio/) | Đối chiếu chi phí, không cần đọc hồ sơ điều trị đầy đủ. |
| [MyHealth](https://github.com/vku2-open-source-2026/junctura-myhealth) | [Người bệnh](https://myhealth.junctura.studio/) | Xem, cấp hoặc thu hồi đồng thuận, và xem lịch sử truy cập. |

`site/` là [trang tổng hợp công khai](site/README.md). `portal/` là cổng Health cũ, chỉ giữ lại để tham chiếu; cổng Tầng 2 hiện tại là Workspace.

## Hai kịch bản chuyển tuyến

1. **Tra cứu giữa ứng dụng chuyên môn.** Clinic ghi phiếu vào DX-OS. Hospital tra cứu bằng mã người bệnh và mã phiếu, gọi `referral-summary` qua lõi. Lõi kiểm quyền và đồng thuận; bên cung cấp xác minh lượt gọi rồi trả phần dữ liệu theo hợp đồng. Người bệnh kiểm tra lịch sử ở MyHealth. Kịch bản này cần cấu hình nhà cung cấp PKI/C4A và quyền gọi như [hướng dẫn demo](demo/README.md).
2. **Điều phối hồ sơ trong Workspace.** Vai trạm y tế mở hồ sơ trực tiếp trong Workspace. Lõi chạy BPMN để giao việc tiếp nhận, khám/chỉ định và phản hồi theo quy trình; cùng một mã hồ sơ đi qua các vai. Không kỳ vọng phiếu lập ở Clinic tự xuất hiện trong hàng việc Workspace. Xem [gói Y tế](pack/README.md) và [hướng dẫn Suite](docs/SUITE.md).

Các [hợp đồng năng lực](contracts/README.md) mô tả dữ liệu vào/ra và mục đích gọi. Clinic cung cấp `pre-visit-summary`, `allergy-list`, `vaccination-history` và `referral-summary`; Hospital cung cấp `prescription-verify` và `claim-verify`. Cấp cứu là đường ngoại lệ có lý do và hậu kiểm. Danh sách dị ứng rỗng không được hiểu là đã xác nhận người bệnh không dị ứng.

## Bắt đầu nhanh

### Kiểm tra mã nguồn gói Y tế

Cần Git và **Node.js 24**. Các bước dưới không cần chạy DX-OS.

```sh
git clone https://github.com/vku2-open-source-2026/junctura-health.git
cd junctura-health
npm run check
npm test
```

Để dựng thư viện giao diện dùng chung, chạy `npm run ui:install`, `npm run ui:test` và `npm run ui:build`. Để kiểm tra lệnh nghiệm thu mà không bật Docker, chạy `npm run acceptance:suite:self-check`.

### Dựng môi trường tích hợp

1. Dùng **cùng một ref Health** cho `suite.json`, tài liệu và Compose. [Manifest trên main](suite.json) chỉ định Core `0.5.0`, Workspace `0.2.0`, Health `0.2.0` và năm app `0.2.1`; [manifest đi kèm tag Health v0.2.0](https://github.com/vku2-open-source-2026/junctura-health/blob/v0.2.0/suite.json) dùng Core và Workspace phiên bản khác. Các số trong manifest là cấu hình bộ, không phải danh sách bản phát hành mới nhất hay phiên bản máy chủ live.
2. Theo [hướng dẫn Suite](docs/SUITE.md) để đặt các repo cạnh nhau, chạy Core trước, rồi chạy `npm run demo:setup` và `npm run demo:seed` trên **môi trường demo riêng** với cùng tenant. Chuẩn bị sáu tệp cấu hình cục bộ và điều kiện host networking như hướng dẫn.
3. Từ thư mục Health, chạy `docker compose -f compose.suite.yaml up -d --build`. Workspace mặc định ở <http://127.0.0.1:5180>; cổng năm app nằm trong [bảng của Suite](docs/SUITE.md#lệnh). Không commit tệp cấu hình đã điền, tài khoản hoặc khóa.

[Biên bản nghiệm thu Suite](docs/SUITE-ACCEPTANCE.md) ghi việc đã chạy và việc bỏ qua trên môi trường kiểm thử; không dùng thay cho kiểm thử liên thông của bản web hiện tại.

## Tài liệu và đóng góp

- [Gói ngành và BPMN](pack/README.md) · [Lược đồ bản ghi](schemas/README.md) · [Hợp đồng năng lực](contracts/README.md)
- [Tính năng từng app](docs/APPS.md) · [Thêm ứng dụng Tầng 3](docs/new-app.md) · [Cấu hình demo](demo/README.md)
- [Đóng góp](CONTRIBUTING.md) · [Lịch sử thay đổi](CHANGELOG.md) · [Báo vấn đề bảo mật](SECURITY.md) · [Thư viện bên thứ ba](THIRD-PARTY.md)

Giấy phép [Apache-2.0](LICENSE) · [Thông báo bản quyền](NOTICE) · [Khai báo REUSE](REUSE.toml).
