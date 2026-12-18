# HUSTLY SHADOW-ARENA

## Tổng quan

Shadow-Arena là đấu trường tổng duyệt cuộc thi dành cho sinh viên, thuộc hướng **ENHANCE** tại HACK@HUSTLY 2026. Sản phẩm giúp người chuẩn bị thi tự làm bài, thử bảo vệ phương án và nhận phản hồi trước cuộc thi thật. Hội đồng AI đặt câu hỏi theo từng vai trò, hỏi tiếp dựa trên câu trả lời và chấm luyện tập theo rubric có dẫn chứng. Phương án tích hợp đề xuất dùng deep link từ trang cuộc thi Hustlyspace sang Arena, cùng liên kết quay lại đúng trang cuộc thi.

## Tính năng hiện tại

| Tính năng | Trạng thái |
| --- | --- |
| Thư viện và chi tiết challenge | Catalog và trang chi tiết đọc và xác thực dữ liệu API v1, hiển thị nguồn, quyền sử dụng và rubric theo từng mức điểm. |
| Solo Sprint | Bản nháp tự lưu trong trình duyệt. Tải lại khi đang soạn giữ nguyên hạn giờ. Khi xác nhận, phiên khóa nguyên văn bài nộp (tối đa 16.000 đơn vị UTF-16). Làm lại tạo phiên mới từ bản nháp. |
| AI War Room | Giao diện gửi bốn lượt theo thứ tự Investor, Investor hỏi tiếp, Skeptic và Technical Judge. Khi lỗi, câu trả lời đã xác nhận được giữ lại để thử lại thủ công. Chế độ mô phỏng hiển thị nhãn Simulated AI. |
| Final Verdict theo rubric | Sau bốn câu trả lời, người dùng có thể yêu cầu bảng điểm theo rubric. Giao diện hiển thị tổng điểm từ server, dẫn chứng, giới hạn và hành động cải thiện. Khi lỗi, bốn lượt được giữ trong bộ nhớ để thử lại. |
| Hustlyspace Integration Contract | Trang `/arena` nhận deep link, mở challenge hợp lệ hoặc catalog và hiển thị liên kết quay lại khi có short code hợp lệ. Vị trí đặt link trên Hustlyspace vẫn là đề xuất. |
| Mock và Live AI | Backend hỗ trợ cả hai chế độ. Luồng API đã chạy qua production smoke test cục bộ với Gemini Native. |
| Bảo vệ tài nguyên phân tán | Upstash Redis giới hạn request và lượt gọi provider, kể cả retry. Đã xác minh bằng Redis thật và provider stub từ hai tiến trình local. |

Frontend đã tích hợp luồng chính qua API v1 (catalog, Solo Sprint, AI War Room, Final Verdict và điều hướng `/arena`); vị trí đặt liên kết trên Hustlyspace vẫn là đề xuất. Final Verdict là phản hồi luyện tập, có thể bỏ sót dẫn chứng liên quan. Public live cần xác minh WAF, quota và cấu hình trên hosting.

## Kiến trúc hệ thống

Nét đứt biểu thị kết nối đang đề xuất từ phía Hustlyspace. Vercel là đích triển khai dự kiến.

```mermaid
flowchart LR
  subgraph Visit["Điểm vào"]
    User(["Người dùng"])
    Host["Hustlyspace"]
  end

  subgraph App["Shadow-Arena · Vercel dự kiến"]
    UI["Next.js Frontend"]
    subgraph Server["Backend · Node.js"]
      API["API v1 & Bảo vệ"] --> Repo[("Kho Challenge")]
      API -->|"Qua bảo vệ"| Core["War Room & Chấm điểm"]
      Core --> Repo
      Core --> Adapter["AI Provider Adapter"]
    end
    UI -->|"API v1"| API
    UI -->|"SSR"| Repo
  end

  subgraph Services["Dịch vụ bên ngoài"]
    Redis[("Upstash Redis")]
    Gemini["Google Gemini API"]
  end

  User --> UI
  Host -.->|"Deep link đề xuất"| UI
  API -->|"Giới hạn phút"| Redis
  Adapter -->|"Ngân sách giờ"| Redis
  Adapter -->|"Live"| Gemini

  classDef focal fill:#fff3e6,stroke:#bf4520,color:#2d3142,stroke-width:2px
  class Core focal
```

## Kiến trúc AI

Sơ đồ mô tả cấu hình live Gemini đã kiểm thử. Hai chế độ suy luận dùng chung `gemini-3.5-flash-lite` trong cấu hình này.

```mermaid
sequenceDiagram
  autonumber
  participant U as Người dùng
  participant E as War Room / Eval Engine
  participant A as AI Provider Adapter
  participant G as Google Gemini API
  participant V as Xác thực & Chấm điểm

  loop War Room · 4 lượt
    U->>E: Gửi bài nộp + lịch sử lượt đã trả lời
    E->>A: Persona Prompt + đề bài & rubric
    A->>G: Yêu cầu JSON (L1,3 FAST · L2,4 REASONING)
    G-->>A: JSON câu hỏi thô
    A->>V: Kiểm tra JSON + trích dẫn UTF-16
    V-->>U: QuestionResponse
  end

  U->>E: Gửi đủ 4 câu trả lời (Final Verdict)
  E->>A: Eval Prompt · REASONING / LOW
  A->>G: Đánh giá từng criterion theo rubric
  G-->>A: JSON điểm & dẫn chứng thô
  A->>V: Xác thực trích dẫn UTF-16 + tính weighted total
  V-->>U: VerdictResponse · API v1 (kèm notice luyện tập)
```

## Công nghệ sử dụng

Next.js App Router, React, TypeScript, Tailwind CSS, Node.js, Google Gemini API và Upstash Redis.

## Cấu trúc thư mục

```text
src/
  app/          # Trang và API Routes
  components/   # Thành phần giao diện
  lib/          # Catalog, War Room, Evaluation và AI
  contracts/    # Contract và validator
  data/         # Challenge mẫu
  types/        # Kiểu dữ liệu nghiệp vụ
tests/          # Unit, integration và E2E
docs/           # Tài liệu kỹ thuật và sản phẩm
```

## Chạy dự án

Tạo `.env.local` từ `.env.example` nếu chưa có. Mẫu dùng `AI_MODE=mock`, không cần khóa Gemini hoặc Redis. Xem [yêu cầu môi trường](docs/requirements.md) để cấu hình live.

```bash
npm ci
npm run dev
```

## Kiểm thử và chạy production

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm run test:e2e
npm run start
```

## Tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| [API Contract](docs/api-contract.md) | API v1 và ví dụ dữ liệu |
| [Bàn giao Backend cho Frontend](docs/backend-handoff.md) | Tích hợp trọn luồng, lỗi, phiên và checklist |
| [Kiến trúc hệ thống](docs/system-architecture.md) | Ranh giới module và luồng xử lý |
| [AI Provider](docs/ai-provider.md) · [Evaluation](docs/evaluation.md) | Cấu hình provider và đánh giá theo rubric |
| [Bảo mật](docs/security.md) · [Triển khai](docs/deployment.md) | Bảo vệ tài nguyên và điều kiện mở truy cập |
| [Tích hợp Hustlyspace](docs/hustlyspace-integration.md) | Deep link và điều hướng quay lại |
| [Điểm mạnh sản phẩm](docs/product-strengths.md) | Đối chiếu tiêu chí HACK@HUSTLY |
| [Yêu cầu môi trường](docs/requirements.md) | Phiên bản, cấu hình và cách chạy |
