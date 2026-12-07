<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Dựng một ứng dụng Tầng 3 mới

Nếu bạn đang làm một ứng dụng Junctura Health mới (Hospital, Pharmacy, MyHealth, Insurance hoặc ứng dụng khác), hãy làm theo thứ tự bên dưới. Mỗi bước cho biết phần nào dùng lại được và phần nào bạn cần tự viết.

Ứng dụng Tầng 3 tự xử lý nghiệp vụ và xây dựng màn hình y tế của mình. App dùng `@junctura/server-client` để lưu dữ liệu nghiệp vụ ở Tầng 1 (`junctura-dxos`) qua `/v2/data`. Không lưu dữ liệu bằng SQLite, tệp hay volume. Các app chỉ trao đổi qua Tầng 1. Chúng không gọi thẳng nhau và không có trạm trung gian chung giữa các app.

## 1. Nguyên tắc: dùng lại Tầng 1, không viết lại

Các chức năng do Tầng 1 đảm nhiệm trong bảng dưới đây có sẵn trong [Junctura DX-OS](https://github.com/vku2-open-source-2026/junctura-dxos). App dùng các chức năng này qua SDK hoặc API.

| Việc | Ai làm | Cách dùng |
| --- | --- | --- |
| Đăng nhập, định danh người dùng | Tầng 1 (Keycloak, OIDC) | Giao diện đăng nhập bằng PKCE; máy chủ kiểm tra token (xem bước 4) |
| Đồng thuận của người bệnh | Tầng 1 | Khai `purpose` và `dataSubject` khi gọi; Tầng 1 kiểm tra đồng thuận |
| Gọi năng lực của app khác, vé dùng một lần | Tầng 1 | `@junctura/server-client`: `execute`, `redeemTicket` |
| Nhật ký không sửa được (chuỗi băm) cho các lần gọi năng lực | Tầng 1 | Tự động; xem trong Console |
| Đăng ký ứng dụng, duyệt, công bố năng lực, cấp grant | Tầng 1 | `npm run demo:setup` ở repo này làm cho cả 5 app demo |
| Lưu bản ghi, tệp, quy trình duyệt (BPMN) | Tầng 1 | `/v2/data`, `/v2/objects`, API workflow; qua `@junctura/server-client` |
| Định nghĩa năng lực dùng chung | Repo này | `@junctura/health-contracts` |
| Giao diện y tế dùng chung | Repo này | `@junctura/health-ui` |
| Nghiệp vụ của app, giao diện, phân quyền theo vai trò trong app | **App tự làm** | |
| Nhật ký thao tác nội bộ của app (ai xem, ai sửa trong app) | Tầng 1 | `/v1/audit-events` (chuỗi băm); không lưu tệp cục bộ |

- Đừng gọi thẳng app khác hoặc đọc database của app đó. Mỗi app gọi thẳng Tầng 1 bằng định danh riêng (`JUNCTURA_APP_ID`, client riêng). Với mỗi lần gọi, Tầng 1 kiểm tra đồng thuận, cấp vé dùng một lần và ghi audit.
- Chỉ lưu dữ liệu nghiệp vụ trong kho bản ghi của Tầng 1 (`/v2/data`). Khai báo schema bằng `PUT /v2/data-schemas/<collection>`. Đọc và ghi bằng `GET/POST/PUT/PATCH /v2/data/<collection>[/<id>]` qua `@junctura/server-client`. Khi sửa bản ghi, gửi `If-Match` theo ETag. Tìm, lọc, sắp xếp và đếm trực tiếp trên dữ liệu Tầng 1. Không giữ bản sao cục bộ.

## 2. Chuẩn bị môi trường

- Cài Node.js 24 (xem `.node-version`), Docker và Docker Compose.
- Clone `junctura-dxos` và `junctura-health` vào cùng thư mục cha với repo app của bạn.
- Chạy Tầng 1 và đăng ký các app demo bằng các lệnh sau (xem [`demo/README.md`](../demo/README.md)).

  ```sh
  # trong junctura-dxos
  npm run setup
  npm run local:up
  # trong junctura-health
  npm run demo:setup
  ```

- `demo:setup` ghi thông tin kết nối riêng của từng app vào `junctura-health/.junctura/demo/junctura-<tên>.env`. Đừng commit tệp này. Bảng dưới đây liệt kê các biến chính.

  | Biến | Ý nghĩa |
  | --- | --- |
  | `JUNCTURA_URL` | Địa chỉ Gateway của Tầng 1 |
  | `JUNCTURA_APP_ID` | ID của ứng dụng đã đăng ký |
  | `JUNCTURA_APP_CLIENT_ID`, `JUNCTURA_APP_CLIENT_SECRET` | Tài khoản kỹ thuật của máy chủ app (bí mật, không đưa ra trình duyệt) |
  | `JUNCTURA_WEB_CLIENT_ID`, `JUNCTURA_ISSUER` | Client đăng nhập của giao diện (PKCE) và nhà cấp định danh |
  | `WEB_PORT` | Cổng giao diện: Clinic 5181, Hospital 5182, MyHealth 5183, Pharmacy 5184, Insurance 5185 |
  | `PROVIDER_HOST`, `PROVIDER_PORT` | Địa chỉ HTTPS để Junctura gọi năng lực của app (chỉ app cung cấp năng lực) |

## 3. Tạo khung ứng dụng

Repo chưa có bộ khởi tạo tự động. Cách nhanh nhất là sao chép khung dưới đây từ [`junctura-clinic`](https://github.com/vku2-open-source-2026/junctura-clinic) rồi đổi tên.

```
junctura-<tên>/
  server/      máy chủ Node: cấu hình, kiểm tra token, API, nghiệp vụ
  web/         giao diện React + Vite dựng trên @junctura/health-ui
  tests/       kiểm thử máy chủ (node --test)
  scripts/     check.mjs (header SPDX, không đóng gói thư viện), check-reuse.mjs
  .github/     ci.yml, mẫu Issue và PR
  LICENSE, LICENSES/, NOTICE, REUSE.toml, requirements-reuse.txt
  README.md, CHANGELOG.md, CONTRIBUTING.md, .env.example, .node-version
```

Sau khi sao chép, đổi tên gói trong `package.json` và `README.md`. Đổi cả cổng và ID client web. Xóa mã nghiệp vụ của Clinic, chỉ giữ phần khung gồm cấu hình, đăng nhập, kiểm tra token, router, `scripts/` và CI.

## 4. Cài gói và đăng nhập

```sh
npm install @junctura/server-client @junctura/health-contracts   # máy chủ
npm --prefix web install @junctura/health-ui                     # giao diện
```

- Giao diện dùng luồng PKCE với `JUNCTURA_WEB_CLIENT_ID`. Người dùng chỉ nhập mật khẩu trên trang Junctura. App không nhận mật khẩu.
- Với mỗi lần gọi API, máy chủ kiểm tra chữ ký RS256, bên cấp token, `azp` và hạn của token. Sau đó, máy chủ lấy vai trò từ danh sách tài khoản của app. Dùng lại `server/jwt.mjs` của Clinic.
- Lấy vai trò từ tài khoản Junctura. Vai trò tương ứng với từng app là `clinic-staff` cho Clinic, `physician` cho Hospital, `pharmacist` cho Pharmacy, `claims-assessor` cho Insurance và `patient` cho MyHealth. Nếu tài khoản không thuộc app, máy chủ trả 403. Mọi thao tác ghi đều cần kiểm tra quyền ở máy chủ, kể cả khi giao diện đã ẩn nút.

## 5. Cung cấp năng lực (nếu app là bên cung cấp)

Bảng trong [README gốc](../README.md#hợp-đồng-năng-lực) cho biết app nào cung cấp và app nào gọi từng năng lực. Nếu app của bạn là bên cung cấp, làm theo các bước sau.

1. Dùng schema đã định nghĩa trong hợp đồng.

   ```js
   import { buildManifest, checkContext, validateValue, getContract } from "@junctura/health-contracts";
   const manifest = buildManifest("allergy-list", process.env.JUNCTURA_APP_ID); // đã được demo:setup công bố
   ```

2. Mở endpoint HTTPS ở `PROVIDER_HOST:PROVIDER_PORT`. Tạo chứng chỉ bằng `npm run provider:pki -- <tên>` trong `junctura-dxos`. Junctura gửi `POST` với `{ invocationId, capability, input }` và đặt vé trong header `Authorization`.
3. App phải đổi vé trước mọi thao tác khác. Sau đó, kiểm tra context theo hợp đồng.

   ```js
   import { createJuncturaClient } from "@junctura/server-client";
   const junctura = createJuncturaClient({
     baseUrl: process.env.JUNCTURA_URL,
     clientId: process.env.JUNCTURA_APP_CLIENT_ID,
     clientSecret: process.env.JUNCTURA_APP_CLIENT_SECRET,
   });

   const redeemed = await junctura.redeemTicket({ authorization: req.headers.authorization, invocationId: body.invocationId, input: body.input });
   if (!redeemed.active) return reply(403);
   const decision = checkContext("allergy-list", redeemed.context);
   if (!decision.allowed) return reply(403, { error: decision.reason });
   ```

4. Xác định người bệnh bằng `redeemed.context.dataSubject`. Đừng lấy thông tin này từ `input`. Chỉ tạo dữ liệu cần thiết. Kiểm tra bằng `validateValue(getContract(slug).outputSchema, output)` rồi trả `200` với đúng dạng `{ "output": ... }`.
5. Mỗi vé chỉ dùng được một lần. Nếu vé không hợp lệ hoặc đã dùng, kết quả đổi vé có `active:false`. App trả 403 và không gửi dữ liệu.

## 6. Gọi năng lực của app khác (nếu app là bên gọi)

```js
const execution = await junctura.execute(
  { kind: "capability", capability: { capabilityId, version, manifestDigest } }, // lấy từ junctura.discover()
  { /* input theo hợp đồng */ },
  undefined,
  { purpose: "treatment", dataSubject: patientSubject },   // purpose phải nằm trong hợp đồng
);
const result = await junctura.waitForExecution(execution.executionId);
```

- `purpose` phải nằm trong danh sách `purposes` của hợp đồng. App phải có tên trong `consumers`.
- Junctura chặn yêu cầu nếu người bệnh chưa đồng thuận. Giao diện phải hiện rõ "không xem được vì chưa có đồng thuận" thay cho trạng thái dữ liệu rỗng.
- Khi cấp cứu, chỉ thêm `emergency: true` và `justification` nếu năng lực có `emergencyAccess: true`. Các lần gọi cấp cứu sẽ được rà soát sau.
- Khi hiển thị dữ liệu nhận qua Junctura, dùng `SourceBadge` và `StaleNotice` để hiện nguồn và thời điểm.

## 7. Giao diện

- Dùng `@junctura/health-ui` cho khung ứng dụng, thanh người bệnh, cảnh báo dị ứng, bảng, form và hộp thoại. Xem quy tắc an toàn hiển thị trong [`docs/DESIGN.md`](DESIGN.md) và đọc thêm [`docs/UX.md`](UX.md). Tính năng của từng app có trong [`docs/APPS.md`](APPS.md).
- Chạy `npm run ui:preview` trong repo này để xem thử tất cả thành phần. Tham khảo các màn hình đang dùng trong `junctura-clinic/web/src`.
- Nếu danh sách dị ứng rỗng, giao diện hiển thị "chưa ghi nhận dị ứng". Đừng hiển thị "không dị ứng".

## 8. Kiểm thử và tài liệu

- Dùng `node --test` để kiểm thử phân quyền, kiểm tra đầu vào, định dạng theo hợp đồng và cách máy chủ xử lý vé không hợp lệ.
- Dùng Vitest để kiểm thử màn hình chính, form, trạng thái lỗi và trạng thái trống.
- Trong `README.md` của app, viết các mục "Yêu cầu", "Build từ mã nguồn" và "Chạy". Ghi rõ app cung cấp và gọi những năng lực nào, các vai trò và biến môi trường.
- Trong `CHANGELOG.md`, ghi mọi thay đổi đáng chú ý vào mục `Unreleased`.

## 9. Quy trình làm việc

1. Mở một Issue cho mỗi việc theo mẫu "Công việc / Task".
2. Tạo nhánh từ `main` theo Issue. Đặt tên nhánh theo dạng `feat/<việc>`, `fix/<việc>` hoặc `docs/<việc>`.
3. Commit theo Conventional Commits. Không push thẳng lên `main`.
4. Khi mở PR, viết tiêu đề tiếng Anh theo Conventional Commits và mô tả tiếng Việt theo mẫu. Thêm `Closes #<số Issue>` vào mô tả. PR cần CI xanh và một người khác duyệt.
5. Nếu cần đổi hợp đồng năng lực, mở PR ở repo `junctura-health` và sửa trong thư mục `contracts/`. Không sửa hợp đồng ở repo app. Nếu thay đổi không tương thích, tăng phiên bản major.

## 10. Danh sách kiểm trước khi mở PR

- [ ] Chạy thành công `npm run check`, `npm run check:reuse` và `npm test`. Với giao diện, chạy thành công `npm run web:test` và `npm run build`
- [ ] Mọi file nguồn có header SPDX ở đầu file (theo mẫu trong `CONTRIBUTING.md`). Khai báo trong `REUSE.toml` các file không hỗ trợ chú thích
- [ ] Không chép thư viện vào repo và không commit `node_modules/`
- [ ] Không commit bí mật (`.env`, khóa, token). Mô tả các biến trong `.env.example`
- [ ] Chỉ dùng dữ liệu giả lập
- [ ] Máy chủ kiểm tra quyền với mọi thao tác ghi
- [ ] Không gọi thẳng app khác, không đọc database của app khác, không lưu dữ liệu nghiệp vụ cục bộ (không SQLite, không ghi tệp dữ liệu, không volume dữ liệu)
- [ ] Giao diện dùng thành phần dùng chung và tuân theo quy tắc an toàn hiển thị
- [ ] Đã cập nhật README và CHANGELOG
