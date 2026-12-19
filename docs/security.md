# Bảo mật và độ tin cậy của Shadow-Arena

Tài liệu này mô tả cách ứng dụng xử lý dữ liệu và giới hạn tài nguyên. Để báo cáo lỗ hổng, xem [chính sách báo cáo bảo mật](../SECURITY.md).

## Cơ chế đã triển khai

```mermaid
flowchart TD
  Host["Hustlyspace"] -. "Deep link đề xuất" .-> UI["Trình duyệt · Arena"]
  UI -->|"POST cùng origin"| Gate["Node.js · giới hạn request theo tiến trình"]
  Gate -->|"Live với bảo vệ chia sẻ"| Admission["Upstash Redis · bộ đếm request"]
  Admission -->|"Cho phép"| Input["Đọc body có giới hạn và xác thực đầu vào"]
  Gate -->|"Mock hoặc live local không dùng Redis"| Input
  Input --> Reserve["Giữ slot, ngân sách và chống trùng theo tiến trình"]
  Reserve --> Adapter["AI Provider Adapter"]
  Adapter -->|"Mock"| Output["Xác thực JSON và nghiệp vụ · giải quyết dẫn chứng"]
  Adapter -->|"Ghi nhận mỗi lần gửi nếu dùng bảo vệ chia sẻ"| Budget["Upstash Redis · ngân sách lượt gọi"]
  Budget -->|"Cho phép"| Provider["AI provider qua HTTPS"]
  Adapter -->|"Live local không dùng Redis"| Provider
  Provider -->|"Phản hồi có giới hạn"| Output
  Output --> Result["API v1 · kết quả hoặc lỗi đã lọc"]
  Result --> UI
```

### Khóa API và dữ liệu

- Hai Arena POST gọi AI từ Node.js qua adapter phía server. Server đọc `AI_API_KEY` và các biến cấu hình provider. Giữ khóa cùng `UPSTASH_REDIS_REST_TOKEN` trong môi trường server, ngoài các biến `NEXT_PUBLIC_*`. `.env.example` để trống thông tin xác thực và `.env.local` được Git ignore.
- Adapter yêu cầu endpoint HTTPS do server cấu hình, từ chối URL có thông tin đăng nhập, query hoặc fragment, và chặn redirect. Chế độ mock không cần khóa hoặc Redis. Trong live, dữ liệu luyện tập cần cho câu hỏi và đánh giá được gửi đến provider đã cấu hình. Chỉ nhập dữ liệu công khai hoặc mô phỏng. Bản nháp lưu trong trình duyệt có thể được đọc trên cùng thiết bị hoặc origin. [Cấu hình provider](ai-provider.md)
- Các GET catalog lấy dữ liệu đã xác thực từ kho challenge của ứng dụng. `GET /api/health` chỉ trả trạng thái liveness của ứng dụng. Các GET này không dùng ngân sách AI.

### Xác thực request và response

- Hai POST dùng `application/json` và giới hạn body ở **128 KiB** tính theo byte UTF-8. Bộ đọc kiểm tra cả `Content-Length` đã khai báo và số byte thực nhận. Hạn đọc là **10 giây**. Body đọc dang dở khi hết hạn trả `400 INVALID_JSON`.
- Validator kiểm tra dạng dữ liệu, giới hạn, ID, thử thách, số lượt đã trả lời, thứ tự persona và dẫn chứng. Server chọn rubric, persona, system prompt, model và endpoint. Bài nộp và transcript được đóng gói dưới dạng dữ liệu JSON trong user message. Chỉ dẫn trong bài nộp vẫn có thể ảnh hưởng đến model.
- Gemini Native yêu cầu JSON có cấu trúc theo schema draft. Các adapter khác yêu cầu JSON qua prompt. Backend giới hạn kích thước phản hồi provider ở **256 KiB**, kiểm tra envelope của transport, parse JSON và xác thực nghiệp vụ. Phản hồi bị chặn, bị cắt hoặc sai schema bị từ chối. [Contract API v1](api-contract.md) · [Chi tiết xác thực provider](ai-provider.md#validation-and-failure-handling)
- AI trả về nguồn và đoạn trích, kèm số lượt nếu nguồn là câu trả lời. Backend tìm đúng một lần xuất hiện nguyên văn trong nguồn đã chỉ định, phân biệt hoa thường và giữ nguyên Unicode, khoảng trắng, dấu câu. Backend tự tính UTF-16 offsets từ 0, với điểm cuối loại trừ, rồi đối chiếu đoạn cắt. Đoạn không tồn tại hoặc khớp nhiều vị trí bị từ chối. Với Verdict, backend kiểm tra tiêu chí và thang điểm, rồi tính điểm tổng theo trọng số từ rubric chuẩn. Đoạn trích đúng vị trí vẫn có thể thiếu ngữ cảnh hoặc chưa bao quát các dẫn chứng khác. [Evaluation](evaluation.md)

<a name="server-settings"></a>

### Giới hạn theo tiến trình

Cả hai Arena POST dùng chung trạng thái trong cùng ngữ cảnh Node.js. Request bị tính vào hạn mức trước khi đọc body. Slot và ngân sách generation chỉ được giữ sau khi dữ liệu hợp lệ.

| Biến server | Mặc định | Khoảng hợp lệ | Phạm vi |
| --- | ---: | ---: | --- |
| `AI_RATE_MAX_REQUESTS` | 60 | 1–10.000 | POST trên mỗi cửa sổ, gồm request sai và trùng |
| `AI_RATE_WINDOW_SECONDS` | 60 | 1–3.600 | Độ dài cửa sổ request, tính bằng giây |
| `AI_MAX_CONCURRENT_REQUESTS` | 2 | 1–32 | Generation đồng thời, kể cả thời gian chờ retry |
| `AI_MAX_GENERATIONS_PER_HOUR` | 120 | 1–10.000 | Ngân sách admission và retry trong một giờ |
| `AI_DUPLICATE_TTL_SECONDS` | 30 | 1–300 | Thời gian chặn request trùng sau thành công, tính bằng giây |

Biến giới hạn local sai làm hai POST trả `500 INTERNAL_ERROR` đã lọc. Các cửa sổ cố định bắt đầu tại lần tính đầu tiên. Mọi caller dùng chung bộ đếm của tiến trình. Ứng dụng không phân nhóm theo IP do client khai báo.

<a name="duplicate-requests-and-session-integrity"></a>

### Chống trùng và tính toàn vẹn của phiên

Guard dùng HMAC-SHA-256 với khóa ngẫu nhiên theo tiến trình để tạo dấu vân tay từ endpoint, chế độ AI và snapshot đã xác thực. Guard chuẩn hóa thứ tự khóa đối tượng, giữ nguyên nội dung submission và transcript. Request trùng bị chặn khi lần trước còn chạy và trong khoảng cooldown sau thành công. Khi xử lý thất bại, slot và trạng thái giữ chỗ được giải phóng. Guard chỉ lưu tối đa 512 digest và thời hạn, không giữ payload hay tái sử dụng phản hồi.

`sessionId` dùng để ghép request và response. Snapshot do client gửi và được kiểm tra cấu trúc, bằng chứng và thứ tự lượt. Hệ thống chưa xác minh chủ sở hữu phiên hay nguồn gốc transcript giữa những request. Tiến trình khác, restart hoặc snapshot đã thay đổi có thể tạo dấu vân tay hoặc trạng thái giữ chỗ khác. Concurrency và chống trùng đều theo tiến trình.

<a name="shared-protection-for-hosted-live"></a>

### Bảo vệ chia sẻ bằng Upstash Redis

Với bảo vệ chia sẻ, Redis tính một đơn vị admission trước khi đọc body và một đơn vị ngân sách ngay trước **mỗi** lần gửi provider, kể cả retry. Hai endpoint và các instance dùng cùng kho, namespace và giới hạn chia sẻ hai bộ đếm. Redis dùng `EVAL` nguyên tử để kiểm tra hạn mức, tăng bộ đếm và đặt TTL khi tạo key. Cửa sổ admission là **60 giây**, ngân sách provider **3.600 giây**. Redis nhận lệnh, tên key theo namespace và giá trị giới hạn. Bài nộp, transcript và ID phiên không nằm trong lệnh.

Khi hết ngân sách, API trả `429 RATE_LIMITED`. Hạn mức request local và shared admission có thể trả `Retry-After`. Giới hạn ở bước gửi provider có thể trả 429 mà không có thời gian chờ. Thiếu cấu hình, lỗi store hoặc phản hồi không hợp lệ ngăn gửi AI và trả `503 AI_UNAVAILABLE`, trừ khi deadline provider đã hết. Mỗi thao tác Redis có hạn **1.500 ms**. Lượt gửi cần xác nhận đã trừ ngân sách. Không hoàn ngân sách khi mất phản hồi Redis hoặc lượt gọi provider thất bại. Live không tự chuyển sang mock hay bỏ qua Redis khi profile yêu cầu bảo vệ chia sẻ.

### Timeout, retry và log

- Timeout provider mặc định **30 giây** cho mỗi mục đích. Profile Gemini Native đã kiểm thử dùng **60 giây FAST** và **90 giây REASONING**. Deadline bao phủ gửi request, nhận headers, đọc body và thời gian chờ retry. `AI_MAX_RETRIES` mặc định `0`. Giá trị `1` cho phép tối đa một retry sau HTTP 503 đủ điều kiện từ Google Gemini Native trực tiếp, khi còn thời gian và ngân sách. Lỗi 429, timeout và đầu ra không hợp lệ không được retry tự động. [Timeout và retry](ai-provider.md#timeout-policy)
- API trả lỗi v1 đã lọc và gắn `Cache-Control: no-store` cùng `X-Request-ID` do server sinh. Các trường hợp chính gồm `429 RATE_LIMITED`, `502 AI_OUTPUT_INVALID`, `503 AI_UNAVAILABLE` và `504 AI_TIMEOUT`. Phản hồi không chuyển tiếp lỗi thô của provider hoặc token.
- Log ứng dụng ghi request ID, endpoint, trạng thái, mã lỗi, thời gian và thông tin lần gọi khi có. Log chẩn đoán giới hạn trường và danh mục lỗi được phép, loại trừ khóa, headers xác thực, fingerprint, prompt, bài nộp, transcript và phản hồi thô. Khi cần trợ giúp, chia sẻ request ID thay cho nội dung phiên. [Chẩn đoán đầu ra](ai-provider.md#diagnosing-invalid-ai-output)

## Bằng chứng kiểm thử

- Bộ kiểm thử hiện có dùng mock hoặc stub cho giới hạn và chống trùng, timeout, retry, shared budget, fail-closed, schema, tính chính xác của vị trí UTF-16 và lỗi đã lọc. Test tích hợp Hustlyspace bao phủ metadata thiếu hoặc sai và URL quay lại giới hạn theo origin. [Kiểm thử backend](backend-testing.md) · [Kiểm thử shared budget](../tests/ai-shared-protection.test.tsx)
- BE-09F kiểm chứng Redis thật qua hai tiến trình Node.js cục bộ cùng namespace thử nghiệm, với provider stub. Đã kiểm tra đồng thời, hết hạn mức, TTL, restart và tính ngân sách retry. [Bằng chứng BE-09F](product-strengths.md)
- Prototype trên Vercel đã chạy bốn câu hỏi và Verdict ở chế độ live với dữ liệu mô phỏng. Smoke test này chưa xác minh WAF, quota, chịu tải, eviction hay failover trên hosting. [Checklist Vercel](vercel-deployment.md#public-live-release-gate)

## Cấu hình production cần xác minh

- Vercel live ở Preview và Production yêu cầu bảo vệ chia sẻ khi ứng dụng nhận diện biến hệ thống Vercel. Bật các biến nhận diện của Vercel, đặt rõ `AI_RESOURCE_PROTECTION=shared` cho live và giữ Preview ở mock khi phù hợp. Cấu hình `UPSTASH_REDIS_REST_URL` là HTTPS REST origin của Upstash và lưu token ghi ở server. Dùng cùng Redis, namespace ổn định và giới hạn cho các instance cùng dùng một ngân sách. `AI_SHARED_REQUESTS_PER_MINUTE` và `AI_SHARED_PROVIDER_CALLS_PER_HOUR` đều nhận số nguyên từ 1 đến 10.000. Namespace dài 1–64 ký tự thường, số hoặc dấu gạch nối, bắt đầu bằng chữ hoặc số. [Biến môi trường Vercel](vercel-deployment.md#environment-profiles)
- Hai function Arena dùng Node.js và khai báo `maxDuration=120` giây. Với `VERCEL=1` ngoài Development, kiểm tra cấu hình live từ chối timeout provider trên 90 giây. Xác minh giới hạn thực tế của Functions và gateway. Cửa sổ cố định có thể cho phép burst qua ranh giới, và bộ đếm lượt gọi không đo token hay chi phí.
- Kiểm chứng giới hạn WAF theo caller, chặn request trước ứng dụng và kiểm soát đường truy cập trực tiếp. Kiểm tra quota, cảnh báo và giới hạn chi tiêu phía provider. Xác minh Redis khi restart, redeploy, mất kết nối và thay đổi namespace. Giới hạn đồng thời toàn hệ thống và chống replay giữa các instance chưa được triển khai. [Điều kiện vận hành](deployment.md) · [Vercel](vercel-deployment.md)

## Tích hợp với Hustlyspace

Trang `/arena` chỉ xử lý metadata điều hướng cho phép, đối chiếu challenge với catalog và dựng link quay lại từ origin cố định `https://www.hustlyspace.com` cùng short code hợp lệ. URL quay lại tùy ý từ client không được dùng. Metadata không hợp lệ đưa người dùng về catalog. Metadata điều hướng không được đưa vào bài nộp gửi AI. Ứng dụng không lấy token đăng nhập, hồ sơ hay kết quả cuộc thi từ Hustlyspace. Điểm đặt link trên website chủ vẫn là đề xuất. Cần xác minh chính sách origin, proxy, framing, thời hạn request và quyền sử dụng dữ liệu trước khi triển khai dạng nhúng hoặc tích hợp native. [Hợp đồng tích hợp](hustlyspace-integration.md)
