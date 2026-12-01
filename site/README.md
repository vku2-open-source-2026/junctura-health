<!-- SPDX-FileCopyrightText: 2026 Junctura Contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

# Trang giới thiệu Junctura Health

Trang tĩnh một tệp, phục vụ tại `health.junctura.studio`: giới thiệu ngắn và dẫn tới năm ứng dụng Tầng 3 (Clinic, Hospital, Pharmacy, Insurance, MyHealth), kèm liên kết sang Junctura Workspace (Tầng 2) và Junctura (Tầng 1). Trang không đăng nhập, không gọi API và không chứa dữ liệu.

Triển khai bằng Caddy hệ thống:

```caddyfile
health.junctura.studio {
	root * /srv/junctura-health
	file_server
}
```

```bash
sudo install -D -m 0644 site/index.html /srv/junctura-health/index.html
```
