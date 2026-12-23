# QuanlyProject

Dự án được tách theo mô hình client - server:

```text
QuanlyProject/
├─ client/   # React + Vite, deploy trên Vercel
└─ server/   # Hono Worker + D1 (SQLite), deploy trên Cloudflare
```

## Tài liệu quy chuẩn

- [Kiến trúc](./client/docs/architecture.md)
- [Quy chuẩn viết file](./client/docs/coding-standards.md)
- [Hợp đồng API](./client/docs/api-contract.md)
- [SQLite và D1](./client/docs/sqlite-d1-rules.md)
- [Triển khai](./client/docs/deployment.md)

## Chạy local

```powershell
Set-Location client
npm install
npm run dev

Set-Location ../server
npm install
npm run db:migrate:local
npm run dev
```

Client không truy cập D1 trực tiếp; mọi dữ liệu phải đi qua API Hono.
