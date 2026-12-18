# Yêu cầu môi trường

Dùng Node.js **24.x**, npm **11.x** và lockfile của dự án. Xem `package.json` để đối chiếu phiên bản khi cập nhật công cụ.

| Thành phần | Phiên bản đang khóa |
| --- | --- |
| Next.js và eslint-config-next | 16.5.2 |
| React và React DOM | 19.3.1 |
| TypeScript | 5.9.3 |
| Tailwind CSS và @tailwindcss/postcss | 4.3.5 |
| PostCSS | 8.5.35 |
| ESLint | 9.39.5 |
| tsx | 4.23.16 |
| @types/node | 24.19.5 |
| @types/react và @types/react-dom | 19.3.4 và 19.3.0 |

ESLint 9 được khóa để tương thích với peer dependencies của cấu hình Next.js. Đánh giá lại ESLint và các plugin cùng lúc khi nâng cấp. Python và các kỹ năng thiết kế cục bộ không thuộc runtime.

## Cấu hình local

Cài dependencies bằng `npm ci`. Nếu chưa có `.env.local`, sao chép từ `.env.example` bằng `cp .env.example .env.local` hoặc `Copy-Item .env.example .env.local` trong PowerShell. Giữ nguyên tệp môi trường đang có. Chạy `npm run dev` và mở [trang chủ](http://localhost:3000) hoặc dùng URL terminal in ra. `.env.local` được Git ignore.

| Biến | Mục đích |
| --- | --- |
| `AI_MODE` | `mock` cho kiểm thử không cần khóa Gemini hay Redis. Chọn `live` cho lần thử đã được duyệt. |
| `AI_PROVIDER` | `gemini-native`, `openai-compatible` hoặc `anthropic` |
| `AI_API_KEY`, `AI_BASE_URL` | Khóa và HTTPS endpoint phía server cho live |
| `AI_GEMINI_AUTH_MODE` | `google-api-key` hoặc `xah-bearer` cho Gemini Native |
| `AI_MODEL_FAST`, `AI_MODEL_REASONING` | Model cho hai mục đích gọi provider |
| `AI_REASONING_EFFORT_FAST`, `AI_REASONING_EFFORT_REASONING` | Mức suy luận tùy chọn theo provider và model |
| `AI_TIMEOUT_FAST_MS`, `AI_TIMEOUT_REASONING_MS` | Deadline cấu hình theo mục đích, mặc định 30.000 ms. Local hỗ trợ 1.000–120.000 ms. |
| `AI_MAX_RETRIES` | Mặc định `0`. Giá trị `1` cho phép retry đủ điều kiện sau HTTP 503 từ Google Gemini Native trực tiếp. |

Cấu hình Gemini từng kiểm thử dùng cùng `gemini-3.5-flash-lite`, FAST `minimal`, REASONING `low`, deadline 60.000/90.000 ms và tối đa một retry đủ điều kiện. Các attempt và backoff dùng chung deadline. Hai AI route trên Vercel có `maxDuration = 120` giây. Cấu hình live ở Vercel ngoài Development chặn provider deadline vượt 90.000 ms. Giữ khóa ở server, ngoài các biến `NEXT_PUBLIC_`. [Cấu hình provider](ai-provider.md) · [Vercel](vercel-deployment.md)

## Giới hạn và bảo vệ tài nguyên

Giới hạn theo process dùng `AI_RATE_MAX_REQUESTS`, `AI_RATE_WINDOW_SECONDS`, `AI_MAX_CONCURRENT_REQUESTS`, `AI_MAX_GENERATIONS_PER_HOUR` và `AI_DUPLICATE_TTL_SECONDS`.

Profile live dùng bảo vệ chia sẻ thiết lập `AI_RESOURCE_PROTECTION=shared`, `AI_SHARED_BUDGET_NAMESPACE`, `AI_SHARED_REQUESTS_PER_MINUTE`, `AI_SHARED_PROVIDER_CALLS_PER_HOUR`, `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN`. Bảo vệ chia sẻ bắt buộc cho live trên Vercel Preview và Production khi nhận diện được biến hệ thống Vercel. Preview nên chạy mock. [Quy tắc bảo vệ](security.md#shared-protection-for-hosted-live)

## Kiểm thử và production local

Chạy typecheck trước production build vì hai lệnh cùng dùng route types trong `.next/`. Chạy E2E sau build. Bộ E2E tự tạo server loopback ở mock mode. Nếu dev server đang dùng cổng 3000, dừng server đó hoặc chạy `npm run start -- --port 3001`. Dùng `GET /api/health` để kiểm tra ứng dụng đang phản hồi. [Hướng dẫn kiểm thử](backend-testing.md) · [Điều kiện triển khai](deployment.md)
