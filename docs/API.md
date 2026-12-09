<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# API và hợp đồng Junctura Health

Health cung cấp hợp đồng, lược đồ và gói ngành. Các endpoint chạy trên Workspace, các ứng dụng và DX-OS.

| Thành phần | Giao diện | Mục đích |
| --- | --- | --- |
| Workspace | `GET /api/pack` | Đọc phần cấu hình pack công khai dùng để hiển thị giao diện. |
| DX-OS | `/v2/data/{collection}` | Truy cập bản ghi theo lược đồ và quyền của ứng dụng. [OpenAPI nền tảng](https://github.com/vku2-open-source-2026/junctura-dxos/blob/main/docs/contracts/foundation-api.openapi.json) |
| DX-OS | `POST /v1/capability-executions` | Yêu cầu thực thi năng lực đã công bố. [OpenAPI năng lực](https://github.com/vku2-open-source-2026/junctura-dxos/blob/main/docs/contracts/capability-api-v1.openapi.json) |

Xem [hướng dẫn nghiệm thu Suite](SUITE.md#chạy-nghiệm-thu-mức-3) để tra cổng và endpoint kiểm tra của từng ứng dụng. Xem [trang giới thiệu tĩnh](../site/README.md) để triển khai trang dẫn tới các ứng dụng công khai.

## Năng lực liên ứng dụng

| Năng lực | Cung cấp | Gọi | Mục đích | Cấp cứu |
| --- | --- | --- | --- | --- |
| [`pre-visit-summary`](../contracts/capabilities/pre-visit-summary.json) | Clinic | Bệnh viện A | `treatment` | Có |
| [`allergy-list`](../contracts/capabilities/allergy-list.json) | Clinic | Bệnh viện A, B và Pharmacy | `treatment`, `dispensing` | Có |
| [`vaccination-history`](../contracts/capabilities/vaccination-history.json) | Clinic | Bệnh viện A | `treatment` | Không |
| [`referral-summary`](../contracts/capabilities/referral-summary.json) | Clinic | Bệnh viện A và B | `referral_intake` | Không |
| [`prescription-verify`](../contracts/capabilities/prescription-verify.json) | Bệnh viện kê đơn | Pharmacy | `dispensing` | Không |
| [`transfer-summary`](../contracts/capabilities/transfer-summary.json) | Bệnh viện chuyển đi | Bệnh viện tiếp nhận | `transfer_intake` | Không |
| [`prescription-dispensed`](../contracts/capabilities/prescription-dispensed.json) | Bệnh viện kê đơn | Pharmacy | `dispensing` | Không |
| [`claim-verify`](../contracts/capabilities/claim-verify.json) | Bệnh viện A | Insurance | `claim_review` | Không |

[Hướng dẫn hợp đồng](../contracts/README.md) mô tả cách dùng `@junctura/health-contracts`, định danh người bệnh, mục đích gọi và quy tắc hiển thị `allergyState`. Xem [luồng chuyển tuyến](SUITE.md#luồng-hai-bệnh-viện) để thử `referral-summary`.

## Phân quyền và dữ liệu trả về

Core kiểm tra lại đồng thuận khi bên cung cấp đổi vé. Thu hồi đồng thuận chặn các lượt truy cập tiếp theo cần đồng thuận. Quản trị viên được cấp quyền có thể duyệt yêu cầu hợp đồng và hậu kiểm cấp cứu trong Console. Sở Y tế theo dõi hồ sơ liên thông trong Workspace.

Hợp đồng giới hạn dữ liệu trả về. Ví dụ, [`claim-verify`](../contracts/capabilities/claim-verify.json) trả kết quả đối chiếu và thời điểm kiểm tra. Xem [hướng dẫn thiết kế](DESIGN.md) cho các quy tắc hiển thị và [nghiệm thu Suite](SUITE.md#chạy-nghiệm-thu-mức-3) để kiểm nhật ký cùng chuỗi băm.

Xem [cách ứng dụng truy cập Core](APPS.md#1-nguyên-tắc-chung) qua [`@junctura/server-client`](https://www.npmjs.com/package/@junctura/server-client), [lược đồ bản ghi](../schemas/README.md) và [quy trình BPMN 2.0](../workflows/README.md).
