# SƠ ĐỒ TRIỂN KHAI HỆ THỐNG (DEPLOYMENT DIAGRAM)
## HỆ THỐNG QUẢN LÝ CHUNG CƯ & THU PHÍ BLUEMOON

| Thuộc tính | Thông tin |
|---|---|
| **Chủ trì (Owner)** | TV2 — Backend Dev 2 (Cư dân, Thống kê & CI/CD) |
| **Mục Checklist** | Mục **6.6** (Deployment Diagram) & Mục **11** (Increment cuối — Deploy Cloud) |
| **Mô hình triển khai** | Static SPA CDN (**Vercel**) + Web Service (**Render**) + Managed PostgreSQL (**Supabase**) + **GitHub Actions CI** |
| **Phiên bản** | v2.0 (Hoàn chỉnh v1.0 & v2.0) |
| **Cập nhật lần cuối** | 2026-12-22 |

![BlueMoon Deployment Diagram](deployment-diagram.png)

---

## 1. Biểu đồ Triển khai (Mermaid Deployment Diagram)

```mermaid
flowchart TB
    subgraph ClientTier["1. Client Tier (Trình duyệt Người dùng)"]
        Browser["Browser (Desktop / Tablet / Mobile)\nReact 18 SPA | HttpOnly Secure Cookies"]
    end

    subgraph CloudProd["Môi trường Cloud Production (HTTPS / TLS)"]
        subgraph VercelTier["2. Frontend Hosting — Vercel CDN"]
            FE["BlueMoon Frontend (Vite Static Bundle)\nhttps://bluemoon-fe.vercel.app\nEnv: VITE_API_BASE_URL, VITE_USE_MOCK=false"]
        end

        subgraph RenderTier["3. Backend Runtime — Render Web Service (Singapore)"]
            BE["BlueMoon API (Node.js 20 + Express)\nhttps://bluemoon-api.onrender.com (Port 10000)\ntrust proxy=1 | Helmet | Multi-Origin CORS\nDual-Token JWT + verifyActiveUser | Zod\nStartup: prisma migrate deploy && npm start\nHealth Check: GET /api/health"]
        end

        subgraph SupabaseTier["4. Database Tier — Supabase PostgreSQL 15"]
            Pooler["Transaction Pooler (:6543)\n?pgbouncer=true&connection_limit=1"]
            Direct["Direct Connection (:5432)\nMigrations & One-time Seed"]
            DB[("PostgreSQL 15\n15 bảng 3NF + 15 Enums\nPartial Unique Index (vehicles)")]
        end
    end

    subgraph CITier["5. CI/CD Pipeline — GitHub & GitHub Actions"]
        Repo["GitHub Repo (hieuct26py/IT3180-bluemoon)\nTrunk-Based Development (main)"]
        JobBE["Job: backend\nPrisma Validate | ESLint | Prettier | Jest Unit"]
        JobIT["Job: backend-integration\npostgres:15-alpine | migrate | seed | Supertest IT"]
        JobFE["Job: frontend\nVitest + RTL | Vite Build"]
    end

    Browser -->|"HTTPS (443) — Tải SPA"| FE
    Browser -->|"HTTPS (443) — REST API\nwithCredentials: true + CORS Whitelist"| BE
    FE -.->|"Cấu hình build-time VITE_API_BASE_URL"| BE
    BE -->|"TLS :6543 (DATABASE_URL)"| Pooler
    BE -.->|"TLS :5432 (DIRECT_URL) — migrate deploy"| Direct
    Pooler --> DB
    Direct --> DB

    Repo -->|"push / pull_request (main)"| JobBE
    Repo -->|"push / pull_request (main)"| JobIT
    Repo -->|"push / pull_request (main)"| JobFE
    JobFE -.->|"Auto-Deploy main"| FE
    JobBE -.->|"Auto-Deploy main (render.yaml)"| BE
```

---

## 2. Ma trận Kết nối & Bảo mật giữa các Tầng (Topology Matrix)

| Nguồn (Source) | Đích (Target) | Giao thức / Cổng | Mục đích & Cơ chế bảo mật |
|---|---|---|---|
| **Browser** | **Vercel CDN** | `HTTPS :443` | Tải giao diện React SPA (HTML/JS/CSS), bảo mật bằng TLS mặc định của Vercel. |
| **Browser** | **Render Web Service** | `HTTPS :443` | Gọi REST API `/api/*`, gửi kèm Cookie `accessToken`/`refreshToken` (`HttpOnly; Secure; SameSite=None`); Render bật `app.set('trust proxy', 1)`, `helmet()`, `express-rate-limit` (`/api/auth`) và whitelist `CORS_ORIGINS` (không dùng `*`). |
| **Render API** | **Supabase Pooler** | `PostgreSQL TLS :6543` | Truy vấn runtime từ Prisma Client qua PgBouncer (`?pgbouncer=true&connection_limit=1`). |
| **Render Startup / CLI** | **Supabase Direct** | `PostgreSQL TLS :5432` | Chạy `npx prisma migrate deploy` tự động khi khởi động và chạy `npm run prisma:seed` thủ công 1 lần đầu. |
| **GitHub Actions** | **GitHub Repo / Checks** | `HTTPS :443` | Tự động chạy kiểm thử trên mọi PR vào `main`: `backend` (Unit), `backend-integration` (`postgres:15-alpine` + Supertest IT), `frontend` (Vitest + Build). |
| **GitHub (`main`)** | **Vercel / Render** | `Webhook HTTPS` | Tự động build & triển khai bản mới khi PR được merge vào `main`. |

---

## 3. Bảng Biến Môi trường Production (Environment Variables)

| Nền tảng | Biến môi trường | Giá trị / Ghi chú bảo mật |
|---|---|---|
| **Vercel (Frontend)** | `VITE_API_BASE_URL` | `https://<render-service>.onrender.com/api` (không có dấu `/` cuối). |
| | `VITE_USE_MOCK` | `false` (bắt buộc tắt MSW mock ở môi trường production). |
| **Render (Backend)** | `NODE_ENV` | `production` (bật `Secure` + `SameSite=None` cho Cookie Auth). |
| | `PORT` | `10000` (mặc định của Render, định nghĩa trong `render.yaml`). |
| | `DATABASE_URL` | URL Supabase **Transaction Pooler** (cổng `6543`, kèm `?pgbouncer=true&connection_limit=1`). |
| | `DIRECT_URL` | URL Supabase **Direct Connection** (cổng `5432`, dùng cho Prisma migrations). |
| | `FRONTEND_URL` | URL chính của Frontend trên Vercel (VD: `https://bluemoon-fe.vercel.app`). |
| | `CORS_ORIGINS` | Danh sách whitelist phân tách dấu phẩy (local + Vercel prod + Vercel preview). |
| | `JWT_ACCESS_SECRET` | Chuỗi bí mật ngẫu nhiên ≥ 32 ký tự (`generateValue: true` trên Render). |
| | `JWT_REFRESH_SECRET` | Chuỗi bí mật ngẫu nhiên ≥ 32 ký tự (`generateValue: true` trên Render). |
| | `JWT_ACCESS_EXPIRES_IN` | `15m` |
| | `JWT_REFRESH_EXPIRES_IN` | `7d` |

---

## 4. Lưu ý Vận hành Thực tế trên Gói Free-Tier

1. **Tách bạch cổng Supabase `6543` và `5432`:** `DATABASE_URL` (Transaction Pooler) chỉ dùng cho truy vấn runtime; `DIRECT_URL` (Direct Connection) bắt buộc cho `npx prisma migrate deploy` để tránh treo prepared statements.
2. **Cross-Site Cookie giữa `*.vercel.app` và `*.onrender.com`:**
   - Backend bật `app.set('trust proxy', 1)` để nhận diện đúng HTTPS sau reverse proxy của Render.
   - `backend/src/lib/token.js` tự động gắn `httpOnly: true, secure: true, sameSite: 'none'` khi `NODE_ENV=production`.
   - `backend/src/lib/corsConfig.js` kiểm tra whitelist `CORS_ORIGINS` và loại bỏ `*` khi bật `credentials: true`.
3. **Cold Start của Render Free-Tier (~30–50 giây):** Service tự ngủ sau 15 phút không có request. Trước khi demo hoặc quay video, mở trước `https://<render-service>.onrender.com/api/health` để đánh thức server và xác nhận kết nối PostgreSQL trả `200 OK`.
4. **Dữ liệu Seed:** Chỉ chạy `npm run prisma:seed` thủ công **1 lần** sau lần migrate đầu tiên (không đặt vào `startCommand` để tránh ghi đè dữ liệu khi redeploy).
