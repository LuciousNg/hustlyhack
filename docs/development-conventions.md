# Quy ước phát triển

## Trách nhiệm theo module

| Phạm vi | Phụ trách |
| --- | --- |
| `src/app/arena/`, `src/components/`, `src/features/arena/`, `src/hooks/`, `public/` | Frontend |
| `src/app/api/`, `src/lib/ai/`, `src/lib/evaluation/`, `src/lib/war-room/`, challenge repository và `src/data/` | Backend |
| `src/contracts/`, `src/types/`, `tests/`, `docs/` | Phối hợp theo phạm vi thay đổi |
| Root layout, global styles, package và lockfile, công cụ build hoặc module dùng chung mới | Hai bên thống nhất trước khi chỉnh |

Giữ contract độc lập với React, session state phía client, SDK provider và cấu hình server. Catalog chuẩn, prompt, provider và thông tin xác thực nằm phía server. Giữ Node.js runtime cho các AI route. Dùng dữ liệu giả lập hoặc tài liệu có quyền sử dụng, giữ nhãn nguồn và phân biệt mock với live. [Quy tắc repo](../AGENTS.md) · [Quy trình và cổng nghiệm thu](../WORKFLOW.md)

## Thiết kế và ghi chú scaffold

Vai trò UI UX Pro Max, cổng thử Astryx, phương án React + Tailwind, cùng phạm vi dùng Taste, Hallmark và Emil đã được ghi trong quy định Frontend. Các skill là công cụ phát triển cục bộ. Kiểm tra lại inventory trước khi áp dụng. [Quy định Frontend](../AGENTS.md#41-frontend-skills-and-design-system-policy)

Ở checkpoint P1, Next.js được cấu hình tắt sinh agent rules và hướng dẫn nâng cấp agent tự động để bảo toàn `AGENTS.md`. P1 đã kiểm tra dependency installation, lint, typecheck, ba smoke test và production build. Kiểm tra trình duyệt chưa thực hiện ở checkpoint đó. UI UX Pro Max được dùng để tham khảo hướng dẫn Next.js. Quyết định design system và Astryx thuộc cổng P1B. [Quy trình P1B](../WORKFLOW.md#10-codex-prompt--p1b-after-accepted-p1)

Yêu cầu nộp bài và tài liệu gốc vẫn nằm trong [WORKFLOW](../WORKFLOW.md), [HACK@HUSTLY Booklet](HACK%40HUSTLY-Booklet.pdf) và [Product Proposal](PRODUCT%20PROPOSAL_%20HUSTLY%20SHADOW-ARENA.md). Chủ repository kiểm soát lịch sử Git và các cổng nghiệm thu.
