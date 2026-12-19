# <img src="docs/assets/shadow-arena-mark.svg" width="36" height="36" alt=""> HUSTLY SHADOW-ARENA

Tự đọc lại bài khó thấy những lỗ hổng mà giám khảo sẽ hỏi tới. Shadow-Arena giúp sinh viên tập bảo vệ bài làm trước hội đồng AI và biết cần sửa gì trước ngày thi.

**[Trải nghiệm Prototype](https://hustlyhack.vercel.app/)**

## Tổng quan

Shadow-Arena là đề xuất **ENHANCE** cho HACK@HUSTLY 2026. Sinh viên chọn một đề mô phỏng, tự làm bài, bảo vệ phương án trước hội đồng AI và nhận phản hồi theo rubric để luyện tập trước cuộc thi thật.

Frontend và Backend đã tích hợp trên `main`. Prototype chạy trên Vercel, dùng API v1 và mở phiên luyện tập không cần đăng nhập. Live AI đã hoàn thành bốn lượt War Room và Final Verdict trên Vercel thông qua Gemini Native API.

## Giao diện sản phẩm

![Trang chủ HUSTLY SHADOW-ARENA](docs/assets/screenshots/landing-page.webp)

| AI War Room | Final Verdict |
| --- | --- |
| ![Câu hỏi Investor và dẫn chứng từ phiên Live AI](docs/assets/screenshots/ai-war-room.webp) | ![Bảng điểm và phản hồi mẫu có nhãn Simulated AI](docs/assets/screenshots/final-verdict.webp) |
| Phiên Live AI trên Vercel. | Chế độ mô phỏng trên bản production cục bộ. |

Xem thêm [chi tiết Challenge](docs/assets/screenshots/challenge-detail.webp) và [Solo Sprint](docs/assets/screenshots/solo-sprint.webp) trên Vercel.

## Luồng trải nghiệm

```mermaid
flowchart LR
  Challenge["Chọn Challenge"] --> Sprint["Solo Sprint"]
  Sprint --> Room["AI War Room"]
  Room --> Verdict["Final Verdict"]
  Verdict --> Retry["Improve & Retry"]
  Retry --> Sprint
```

## Tính năng hiện tại

| Tính năng | Trạng thái |
| --- | --- |
| Thư viện và chi tiết challenge | Catalog và trang chi tiết đọc và xác thực dữ liệu API v1, hiển thị nguồn, quyền sử dụng và rubric theo từng mức điểm. |
| Solo Sprint | Bản nháp tự lưu trong trình duyệt. Tải lại khi đang soạn giữ nguyên hạn giờ. Khi xác nhận, phiên khóa nguyên văn bài nộp (tối đa 16.000 đơn vị UTF-16). Làm lại tạo phiên mới từ bản nháp. |
| AI War Room | Giao diện gửi bốn lượt theo thứ tự Investor, Investor hỏi tiếp, Skeptic và Technical Judge. Khi lỗi, câu trả lời đã xác nhận được giữ lại để thử lại thủ công. Chế độ mô phỏng hiển thị nhãn Simulated AI. |
| Final Verdict theo rubric | Sau bốn câu trả lời, người dùng có thể yêu cầu bảng điểm theo rubric. Giao diện hiển thị tổng điểm từ server, dẫn chứng, giới hạn và hành động cải thiện. Khi lỗi, bốn lượt được giữ trong bộ nhớ để thử lại. |
| Hustlyspace Integration Contract | Trang `/arena` nhận deep link, mở challenge hợp lệ hoặc catalog và hiển thị liên kết quay lại khi có short code hợp lệ. Vị trí đặt link trên Hustlyspace vẫn là đề xuất. |
| Mock và Live AI | Chế độ mô phỏng chạy được không cần khóa và gắn nhãn **Simulated AI**. Live AI gọi Gemini Native API từ server. |
| Bảo vệ tài nguyên phân tán | Upstash Redis giới hạn request và lượt gọi provider, kể cả retry. Đã xác minh bằng Redis thật và provider stub từ hai tiến trình local. |

Final Verdict là phản hồi luyện tập và có thể bỏ sót dẫn chứng liên quan. Vị trí đặt deep link trên Hustlyspace vẫn cần BTC xác nhận. Trước khi vận hành ở quy mô lớn, cần kiểm chứng WAF, quota, khả năng chịu tải và giới hạn đồng thời trên hosting.

## Kiến trúc hệ thống

Nét đứt biểu thị deep link đề xuất từ Hustlyspace. Trong profile hosted live, hai Arena POST dùng Upstash Redis để giới hạn request và ngân sách lượt gọi provider.

```mermaid
flowchart LR
  subgraph Visit["Điểm vào"]
    User(["Người dùng"])
    Host["Hustlyspace"]
  end

  subgraph App["Shadow-Arena · Vercel"]
    UI["Next.js Frontend"]
    subgraph Server["Backend · Node.js"]
      API["API v1"] --> Repo[("Challenge Catalog & Rubric")]
      API --> Guard["Bảo vệ request"]
      Guard --> War["War Room Engine"]
      Guard --> Eval["Evaluation Engine"]
      War --> Repo
      Eval --> Repo
      War --> Adapter["AI Provider Adapter"]
      Eval --> Adapter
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
  Guard -->|"Giới hạn request theo phút"| Redis
  Adapter -->|"Ngân sách lượt gọi theo giờ"| Redis
  Adapter -->|"Live"| Gemini

```

## Kiến trúc AI

Profile Gemini Native đã kiểm thử dùng `gemini-3.5-flash-lite` cho FAST (MINIMAL, 60 giây) và REASONING (LOW, 90 giây). Profile này cho phép tối đa một retry với HTTP 503 đủ điều kiện từ Google trong cùng deadline.

```mermaid
sequenceDiagram
  participant U as Người dùng
  participant E as War Room / Eval Engine
  participant A as AI Provider Adapter
  participant G as Google Gemini API
  participant V as Evidence Resolution & Domain Validation
  participant S as Weighted Scoring Engine

  Note over U,E: Investor → Investor hỏi tiếp → Skeptic → Technical Judge
  loop War Room · 4 lượt
    U->>E: Gửi bài nộp + lịch sử lượt đã trả lời
    E->>A: Persona Prompt + đề bài & rubric
    A->>G: Gemini Native · JSON có cấu trúc (lượt 1, 3 FAST · lượt 2, 4 REASONING)
    G-->>A: JSON câu hỏi, nguồn và đoạn trích
    A->>V: Tìm đoạn trích nguyên văn, tính offset UTF-16 và xác thực
    V-->>U: QuestionResponse
  end

  U->>E: Gửi nguyên bài nộp và transcript đủ 4 lượt
  E->>A: Eval Prompt · REASONING / LOW
  A->>G: Gemini Native · JSON điểm từng tiêu chí và phản hồi
  G-->>A: Điểm từng tiêu chí, nguồn và đoạn trích
  A->>V: Tìm đoạn trích nguyên văn, tính offset UTF-16 và xác thực
  V->>S: Điểm từng tiêu chí và rubric chuẩn
  S-->>E: Tổng điểm có trọng số
  E-->>U: Final Verdict Response · kèm thông báo luyện tập
```

AI chọn nguồn và trích dẫn. Backend tự tính offsets UTF-16, kiểm tra trích dẫn khớp văn bản gốc và tính điểm tổng theo rubric. Mức độ diễn giải và bao phủ dẫn chứng vẫn phụ thuộc vào đầu ra AI.

## Công nghệ sử dụng

Next.js App Router, React, TypeScript, Tailwind CSS, Astryx, Node.js, Google Gemini API, Upstash Redis và Vercel.

## Cấu trúc thư mục

```text
src/
  app/          # Trang và API Routes
  components/   # Thành phần giao diện
  features/     # Catalog, Solo Sprint, War Room và Verdict
  lib/          # Catalog, War Room, Evaluation và AI
  contracts/    # Contract và validator
  data/         # Challenge mẫu
  types/        # Kiểu dữ liệu nghiệp vụ
tests/          # Unit, integration và E2E
docs/           # Tài liệu kỹ thuật và sản phẩm
```

## Chạy dự án

Dùng Node.js 24 và npm 11. Tạo `.env.local` từ `.env.example` nếu chưa có. Mẫu dùng `AI_MODE=mock`, không cần khóa Gemini hoặc Redis. Xem [yêu cầu môi trường](docs/requirements.md) để cấu hình live.

```bash
npm ci
npm run dev
```

## Kiểm thử và chạy production

Dùng `AI_MODE=mock` khi chạy regression cục bộ.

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
| [Triển khai](docs/deployment.md) · [Vercel](docs/vercel-deployment.md) | Điều kiện mở truy cập và vận hành |
| [Tích hợp Hustlyspace](docs/hustlyspace-integration.md) | Deep link và điều hướng quay lại |
| [Điểm mạnh sản phẩm](docs/product-strengths.md) | Đối chiếu tiêu chí HACK@HUSTLY |
| [Yêu cầu môi trường](docs/requirements.md) | Phiên bản, cấu hình và cách chạy |

## Bảo mật

Dùng kênh báo cáo riêng tư theo [chính sách bảo mật](SECURITY.md). Xem [cơ chế bảo mật và giới hạn vận hành](docs/security.md) để biết chi tiết.

## Giấy phép

Mã nguồn do dự án sở hữu được cấp phép theo [giấy phép MIT](LICENSE) (SPDX: `MIT`). Thương hiệu, hình ảnh, tài liệu cuộc thi, đề bài, rubric và tài nguyên bên thứ ba có thể có điều khoản riêng. Kiểm tra nguồn và quyền sử dụng của từng tài nguyên trước khi tái sử dụng.
