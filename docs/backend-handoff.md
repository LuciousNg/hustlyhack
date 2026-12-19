# Bàn giao Backend cho Frontend

Đây là hướng dẫn tích hợp chính thức. Dùng các kiểu và validator trong repository để xác thực dữ liệu. Tài liệu [API v1](api-contract.md) giữ định nghĩa wire format và các ràng buộc chi tiết.

## 1. Tổng quan Backend

Next.js App Router chạy các AI route trên Node.js. Challenge Repository cung cấp catalog và rubric chuẩn từ dữ liệu server. War Room Engine dựng câu hỏi, Evaluation Engine chấm theo rubric, AI Provider Adapter xử lý mock hoặc Gemini Native live. Evidence Resolver xác thực trích dẫn và xác định UTF-16 offsets. Scoring Engine tính tổng có trọng số. Cổng bảo vệ giới hạn request, generation và lượt gọi provider.

Frontend có thể dùng catalog, chi tiết challenge, health, bốn lượt War Room, Verdict và helper deep link. Các màn hình chính và deep link đã nối vào Frontend trên main. Prototype trên Vercel đã chạy đủ bốn lượt War Room và Final Verdict ở live mode. Checklist bên dưới dùng để kiểm thử lại thay đổi tích hợp. [Kiến trúc hệ thống](system-architecture.md)

## 2. Chạy nhanh

Dùng Node.js 24.x và npm 11.x. Từ thư mục gốc, trên PowerShell:

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
$env:AI_MODE = 'mock'
npm run dev
```

Mở `http://localhost:3000` hoặc cổng do terminal báo. Mock chạy được khi để trống cả khóa Gemini và Redis. Trong terminal khác, kiểm tra `Invoke-RestMethod http://localhost:3000/api/health`.

Để thử **local live** có phê duyệt, dùng một terminal riêng, nạp profile Google Gemini Native trong `.env.local` và cung cấp `AI_API_KEY` ở server. Profile đã kiểm thử dùng `AI_MODE=live`, `AI_PROVIDER=gemini-native`, `AI_GEMINI_AUTH_MODE=google-api-key`, `AI_BASE_URL=https://generativelanguage.googleapis.com`, `gemini-3.5-flash-lite` cho cả hai model, effort `minimal`/`low`, deadline `60000`/`90000` và `AI_MAX_RETRIES=1`. Dừng server mock trước khi chạy lại ở live mode hoặc dùng cổng khác. Local live có thể dùng giới hạn theo process. Live trên Vercel Preview và Production cần bảo vệ Redis dùng chung. [Yêu cầu môi trường](requirements.md) · [Cấu hình Vercel](vercel-deployment.md)

Kiểm thử production trên loopback ở mock mode:

```powershell
$env:AI_MODE = 'mock'
npm run build
npm run test:e2e
npm run start -- --hostname 127.0.0.1 --port 3206
Invoke-RestMethod http://127.0.0.1:3206/api/health
```

Chạy dòng health check trong terminal khác khi server đang chạy. Dùng dữ liệu giả lập. [Hướng dẫn kiểm thử Backend](backend-testing.md)

## 3. API reference

Dùng path tương đối cùng origin. GET không có body JSON. Hai POST dùng `Content-Type: application/json`. Thành công trả HTTP 200 với dữ liệu trực tiếp. Cả hai Arena POST gắn `X-Request-ID` và `Cache-Control: no-store` cho phản hồi do ứng dụng xử lý.

### GET /api/health

Dùng để kiểm tra ứng dụng đang phục vụ. Không có field bắt buộc hay tùy chọn trong request. Gọi `GET /api/health` không body. HTTP 200 trả chính xác:

```json
{"status":"ok"}
```

Có header `Cache-Control: no-store`. Handler không gọi catalog, Gemini hoặc Redis và không có lỗi nghiệp vụ v1 riêng. Lỗi từ mạng hoặc hosting có thể xảy ra trước handler.

### GET /api/challenges

Gọi khi mở Arena Home để lấy catalog. Không có field bắt buộc hoặc tùy chọn. Gọi `GET /api/challenges` không body và không query. Response là `{ challenges: Challenge[] }`, mỗi phần tử chứa đầy đủ dữ liệu chi tiết. Response rỗng hợp lệ:

```json
{"challenges":[]}
```

Catalog server hiện có `campus-room-pilot`. Query không được hỗ trợ trả `400 VALIDATION_ERROR`, lỗi catalog trả `500 INTERNAL_ERROR`. Dùng `validateChallengesResponse`. [Ví dụ đầy đủ, trường challengeListResponse](api-examples.json)

### GET /api/challenges/[id]

Gọi khi chọn challenge từ catalog hoặc sau khi resolve deep link. `id` là path parameter bắt buộc, tối đa 64 ký tự. Dùng chữ/số ASCII viết thường, các đoạn phân cách bởi một dấu gạch ngang. Không có body, query hoặc field tùy chọn. Ví dụ `GET /api/challenges/campus-room-pilot`. Encode `id` bằng `encodeURIComponent` khi ghép URL.

Response là `{ challenge: Challenge }`. `Challenge` gồm `id`, `title`, `description`, `domain`, `difficulty`, `durationMinutes`, `context`, `expectedOutput`, `constraints`, `source` và `rubric`. `source.url` là trường tùy chọn. Từng rubric criterion chứa `id`, `name`, `description`, `weight`, `scale` và `levels`. Ví dụ JSON đầy đủ nằm ở `challengeDetailResponse` trong bộ fixture offline. ID catalog của fixture là `campus-booking`. Khi gọi server thật, lấy ID từ catalog đang chạy. Dùng `validateChallengeResponse(body, id)`. Lỗi handler gồm `400 VALIDATION_ERROR` (ID sai cú pháp hoặc có query), `404 CHALLENGE_NOT_FOUND` (ID hợp lệ nhưng không có trong catalog), và `500 INTERNAL_ERROR`. [Ví dụ JSON đầy đủ](api-examples.json)

### POST /api/arena/question

Gọi khi bài đã được nộp và đóng băng, có 0–3 lượt đã trả lời, và UI cần câu tiếp theo. Bốn field `sessionId`, `challengeId`, `submission`, `turns` đều bắt buộc. Không có field tùy chọn cấp request. `turns` là mảng `{ question: JudgeQuestion, answer: string }` theo thứ tự. Lượt đầu gửi mảng rỗng. Bài làm và mỗi câu trả lời phải có nội dung, tối đa 16.000 và 4.000 đơn vị UTF-16 tương ứng. Body UTF-8 tối đa 128 KiB.

```json
{
  "sessionId": "verdict-api-demo",
  "challengeId": "campus-room-pilot",
  "submission": "We expect to reduce room conflicts by 50%.",
  "turns": []
}
```

Response `QuestionResponse` gồm `sessionId`, `challengeId`, `mode` và `question`. Ví dụ phản hồi mock:

```json
{
  "sessionId": "verdict-api-demo",
  "challengeId": "campus-room-pilot",
  "mode": "mock",
  "question": {
    "turn": 1,
    "persona": "investor",
    "question": "What evidence would justify investing pilot resources in the claim “We expect to reduce room conflicts by 50%.”?",
    "evidence": {"source": "submission", "start": 0, "end": 42, "quote": "We expect to reduce room conflicts by 50%."},
    "intent": "Simulated question to probe a submission claim."
  }
}
```

`turn`, `persona`, `question`, `evidence` và `intent` đều bắt buộc trong `JudgeQuestion`. `followUpToTurn` tùy chọn trong kiểu v1, được server điền ở các lượt 2–4. `evidence.turn` bắt buộc nếu `source=answer`. Dùng `validateQuestionResponse(body, request, catalog)`. Có thể nhận mọi lỗi Arena POST trong bảng ở mục 8, gồm `409 INVALID_SESSION_STATE` nếu đã đủ bốn lượt trả lời.

### POST /api/arena/verdict

Gọi sau khi đã lưu đủ bốn lượt hoàn chỉnh và không còn câu hỏi pending. Request có đúng bốn field như question, với `turns.length === 4`. Không gửi state, điểm hoặc rubric của client. Response `VerdictResponse` gồm `sessionId`, `challengeId`, `mode` và `verdict`. Các field trong `FinalVerdict` được liệt kê ở mục 7. Dùng `validateVerdictResponse(body, request, catalog)`. Có thể nhận mọi lỗi Arena POST ở mục 8, gồm `409 INVALID_SESSION_STATE` khi snapshot hợp lệ nhưng mới có 0–3 lượt.

Để dùng **request và response JSON đầy đủ** từ fixture đã bắt qua HTTP mock, đọc hai trường `request` và `response` bên dưới. Request chứa nguyên bốn object câu hỏi và câu trả lời. Response có total 0/100 và các điểm placeholder của mock.

```powershell
$fixture = Get-Content -Raw docs/verdict-http-example.json | ConvertFrom-Json -AsHashtable
$fixture.request | ConvertTo-Json -Depth 20
$fixture.response | ConvertTo-Json -Depth 20
```

[Verdict request và response JSON](verdict-http-example.json)

## 4. Luồng người dùng hoàn chỉnh

| Bước | Hành động Frontend và điều kiện chuyển màn hình |
| --- | --- |
| Arena Home | Gọi catalog, lưu danh sách đã xác thực. Resolve deep link sau khi có catalog. Cho chọn challenge hoặc hiển thị trạng thái rỗng. |
| Challenge Detail | Gọi detail theo ID, lưu cả nội dung, nguồn, quyền sử dụng, duration và rubric. Bắt đầu tập khi đã có challenge hợp lệ. |
| Solo Sprint | Tạo session ID, lưu thời gian và draft ở client. Cho sửa draft trong `sprinting`. Không gọi AI trong lúc soạn. |
| Submit | Kiểm tra draft, đóng băng chuỗi submission chính xác và chuyển sang `submitted`. Khi vào War Room, chuyển `examining` và gọi question với `turns: []`. |
| Turn 1 → Answer 1 | Xác thực response, giữ nguyên envelope và hiển thị Investor. Khi người dùng xác nhận câu trả lời hợp lệ, nối `{ question, answer }` rồi mới gọi question với một lượt. |
| Turn 2 → Answer 2 | Hiển thị Investor hỏi tiếp. Sau khi ghi Answer 2, gửi snapshot hai lượt để nhận Turn 3. |
| Turn 3 → Answer 3 | Hiển thị Skeptic. Sau khi ghi Answer 3, gửi snapshot ba lượt để nhận Turn 4. |
| Turn 4 → Answer 4 | Hiển thị Technical Judge. Lưu Answer 4, xóa pending question và mở hành động Verdict. Từ đây không gọi question. |
| Final Verdict | Gửi snapshot bốn lượt khi hành động sẵn sàng. Chỉ chuyển sang `completed` và mở scorecard sau response hợp lệ. Giữ bài và transcript nếu thất bại. |

Mọi lần gọi AI gửi cùng `sessionId`, `challengeId`, submission bất biến và toàn bộ các lượt đã trả lời đến thời điểm gửi.

```mermaid
sequenceDiagram
  participant U as Người dùng
  participant F as Frontend
  participant B as Backend
  F->>B: GET /api/challenges
  B-->>F: Catalog
  U->>F: Chọn challenge
  F->>B: GET /api/challenges/[id]
  B-->>F: Challenge và rubric
  U->>F: Tập và nộp bài
  Note over F: Đóng băng submission tại client
  loop 4 lượt, gửi lịch sử đã trả lời
    F->>B: POST /api/arena/question
    B-->>F: QuestionResponse
    F-->>U: Hiển thị câu hỏi và dẫn chứng
    U->>F: Xác nhận câu trả lời
    Note over F: Nối object question nguyên vẹn và answer
  end
  F->>B: POST /api/arena/verdict
  B-->>F: VerdictResponse
  F-->>U: Scorecard luyện tập
```

## 5. Quản lý session

Session do Frontend lưu dưới dạng snapshot. Dùng `crypto.randomUUID()` hoặc ID hợp lệ theo cú pháp ID v1, tối đa 64 ký tự. `PracticeSession.id` được ánh xạ thành `sessionId` khi gửi. Giữ `challengeId`, `startedAt`, `expiresAt`, submission, `turns`, `pendingQuestion` và verdict theo kiểu `PracticeSession`. Lưu nguyên từng `QuestionResponse` kèm snapshot đang làm và dùng chính object `response.question` trong transcript. Envelope có `mode`, ID và question. Wire format của mỗi lượt chỉ nhận object question và answer. Đừng gửi cả envelope thay cho question.

- Chỉ chuyển `ready → sprinting → submitted → examining → completed`. `ready` có thời gian và submission là `null`. Khi bắt đầu, dùng UTC ISO có milliseconds và tính `expiresAt = startedAt + durationMinutes`.
- Giữ nguyên ID, challenge, timestamps sau khi bắt đầu, submission sau khi nộp và lịch sử đã trả lời. Resume dùng cùng timestamps. Deadline thuộc Solo Sprint. Backend AI không nhận timestamp và deadline đó không kết thúc War Room.
- `examining` có 0–4 lượt đã trả lời và có thể có một câu pending. Sau Answer 4, không còn pending và snapshot đủ điều kiện Verdict. `completed` cần bốn lượt, không có pending và Verdict hợp lệ. Thử lại cả bài dùng session ID mới.
- Dùng `validatePracticeSession` cho cập nhật bên trong một state và `validateSessionTransition` khi chuyển state. Session ID tương quan dữ liệu giữa request và response. Nó không xác thực người dùng, nguồn gốc transcript hoặc quyền sở hữu.

## 6. Tích hợp War Room

| Lượt | `persona` | Dẫn chứng của câu hỏi mới |
| --- | --- | --- |
| 1 | `investor` | Submission |
| 2 | `investor` | Answer 1, `followUpToTurn: 1` |
| 3 | `skeptic` | Answer 2, `followUpToTurn: 2` |
| 4 | `technical_judge` | Answer 3, `followUpToTurn: 3` |

Hiển thị `question.question`, nhãn persona theo `persona`, số lượt `turn` và bình luận ngắn `intent` nếu cần. `intent` là mục đích công khai của câu hỏi. `followUpToTurn` cho phép liên kết tới lượt liên quan. Dùng trực tiếp câu hỏi Backend trả về. Không tự sinh, thay persona, bỏ field hay dựng lại question từ chuỗi được render.

Dẫn chứng `submission` trỏ tới bài đã đóng băng. Dẫn chứng `answer` trỏ tới `turns[evidence.turn - 1].answer`. Offset `start` và `end` tính theo UTF-16, từ 0, cuối loại trừ. `source.slice(start, end)` phải bằng `quote`. Lưu bản gốc khi render và gửi request, gồm emoji, Unicode và khoảng trắng. Hiển thị câu hỏi, câu trả lời và dẫn chứng dưới dạng text.

Bật **Tiếp tục** khi câu pending hiện tại có câu trả lời hợp lệ và chưa có request đang chạy. Khóa đồng bộ trước khi gửi để double-click không tạo lượt thứ hai. Khi người dùng xác nhận, ghi câu trả lời đúng một lần. Nếu request hỏi lượt kế tiếp thất bại, gửi lại snapshot đã ghi khi người dùng chọn thử lại. Khi đã có câu kế tiếp, dùng câu đó thay vì gửi lại request cũ.

## 7. Tích hợp Final Verdict

`FinalVerdict` có tất cả các field sau. Dùng response đã xác thực và rubric đã lưu của chính challenge đó.

| Field | Hiển thị |
| --- | --- |
| `totalScore` | Điểm có trọng số trên 100 do Backend tính. Giữ nguyên giá trị. |
| `criteria[]` | Ghép `criterionId` với rubric để hiện tên, thang điểm và `weight`. Hiện `score` và `rationale` từ Backend. |
| `criteria[].evidence` | `observed` chứa `references` trích theo quy tắc UTF-16. `missing` chứa `reason` giải thích dẫn chứng còn thiếu. |
| `strengths`, `gaps` | Điểm mạnh và điểm còn thiếu. Mảng có thể rỗng. |
| `highlights` | Đoạn nổi bật có source và offsets đã kiểm chứng. |
| `actions[]` | Hiện `action` theo thứ tự `priority`, nối `criterionIds` với rubric để gắn nhãn. |
| `confidence`, `limitations`, `notice` | Hiện mức tin cậy, giới hạn và thông báo luyện tập. |

Giữ nghĩa của notice `AI-assisted practice, not an official contest result.` khi hiển thị bản dịch. Không tự thay điểm criterion hay total. Kết quả thuộc phiên luyện tập, không liên quan đến điểm chấm thi chính thức.

## 8. Xử lý lỗi

| HTTP | Error code | Ý nghĩa | Frontend behavior | Retry policy |
| --- | --- | --- | --- | --- |
| 400 | `INVALID_JSON` | JSON lỗi, thiếu body hoặc vượt deadline đọc body | Giữ draft và snapshot, kiểm tra cách serialize | Chỉ gửi lại sau khi sửa nguyên nhân |
| 400 | `VALIDATION_ERROR` | ID, field, giới hạn, transcript hoặc dẫn chứng sai | Hiện lỗi hợp lệ hóa, kiểm tra shape và field | Sửa đầu vào hoặc bắt đầu phiên mới nếu cần sửa submission đã đóng băng |
| 404 | `CHALLENGE_NOT_FOUND` | ID hợp lệ nhưng đã vắng khỏi catalog | Giữ dữ liệu và tải lại catalog | Chọn challenge hợp lệ trước khi thử |
| 409 | `INVALID_SESSION_STATE` | Hỏi sau 4 lượt, yêu cầu Verdict quá sớm hoặc sai trạng thái | Khôi phục hành động phù hợp với snapshot | Gửi đúng endpoint và số lượt |
| 413 | `PAYLOAD_TOO_LARGE` | Body vượt 128 KiB | Giữ dữ liệu, giải thích giới hạn, cho mở phiên mới nếu cần | Sau khi điều chỉnh kích thước |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Content type sai | Đặt `application/json` | Sau khi sửa header |
| 429 | `RATE_LIMITED` | Rate, concurrency, duplicate, ngân sách local/shared hoặc rate phía provider | Hiện trạng thái chờ và khóa retry theo hint nếu có | Người dùng thử lại sau thời gian chờ. Không tự lặp khi thiếu hint |
| 500 | `INTERNAL_ERROR` | Lỗi đã lọc phía server | Hiện lỗi chung và giữ snapshot. Dùng request ID khi báo lỗi | Thử lại thủ công khi dịch vụ có thể phục hồi |
| 502 | `AI_OUTPUT_INVALID` | Đầu ra sai JSON, schema hoặc dẫn chứng | Giữ snapshot và báo chưa tạo được kết quả | Chỉ retry theo thao tác người dùng |
| 503 | `AI_UNAVAILABLE` | Cấu hình, khóa, provider, mạng hoặc shared store không khả dụng | Giữ snapshot, hiện dịch vụ tạm không sẵn sàng | Thử lại thủ công khi có thể phục hồi |
| 504 | `AI_TIMEOUT` | Vượt deadline provider | Giữ câu hỏi, bài làm, transcript và hành động chờ | Thử lại thủ công với đúng snapshot |

Public error có `{ error: { code, message, issues?, retryAfterSeconds? } }`. Dùng `validateApiErrorResponse`. Lấy hint từ `Retry-After` hoặc `error.retryAfterSeconds` khi có. Giới hạn local và shared admission có thể trả cả hai; shared attempt budget hoặc upstream 429 có thể không kèm hint. **Contract dùng `VALIDATION_ERROR`, không có mã `INVALID_REQUEST`.** Kiểm tra content type và xử lý riêng lỗi network hoặc platform có HTML. Không hardcode mọi 400, 503 hoặc 504 thành cùng một nguyên nhân. Thành công có thể đã xảy ra trên server ngay cả khi client mất kết nối. Duplicate 429 không trả lại response trước đó. Tất cả lỗi giữ nguyên dữ liệu luyện tập và không tự chuyển live sang mock.

## 9. Loading và timeout

| Thành phần | Giới hạn |
| --- | --- |
| Đọc body Arena | 10 giây |
| Provider FAST / REASONING | 60 / 90 giây trong profile Gemini đã kiểm thử. Mặc định adapter khi không cấu hình là 30 / 30 giây |
| Vercel `maxDuration` | 120 giây ở hai AI route |
| Client gọi trực tiếp | Đề xuất 130 giây |
| Retry provider | Tối đa 1 nếu bật `AI_MAX_RETRIES=1`, đủ điều kiện HTTP 503 từ Google Gemini Native trực tiếp và còn ngân sách, deadline. Mặc định 0 |

Có loading theo từng hành động và giữ khóa cho request đang chạy. Hủy chờ phía client bằng `AbortController` khi rời luồng hoặc chủ động hủy. Không xem hủy chờ là xác nhận server chưa xử lý. Bỏ qua kết quả đến muộn nếu request không còn thuộc phiên/hành động hiện tại. Khi lỗi hoặc hủy, xác nhận trạng thái rồi cho người dùng gửi lại đúng snapshot nếu phù hợp. Timer Solo Sprint không được tự hủy phiên đang hỏi AI. Timeout 130 giây áp dụng gợi ý cho cuộc gọi trực tiếp; kiểm chứng gateway hoặc proxy của website chủ trước khi tích hợp.

## 10. Hustlyspace Integration Contract

Deep link chỉ đưa metadata vào `/arena`. Ví dụ synthetic:

```text
/arena?source=hustlyspace&competitionRef=demo-hackathon-01&competitionType=hackathon&competitionShortCode=Demo-Cup_01&lang=vi&theme=system
```

| Trường | Quy tắc |
| --- | --- |
| `source` | Bắt buộc. Giá trị `hustlyspace`. |
| `competitionRef` | Bắt buộc. 1–64 ASCII, bắt đầu bằng chữ/số, có thể chứa `-` hoặc `_` sau ký tự đầu. |
| `competitionType` | Bắt buộc. `hackathon`, `case-competition`, `pitch-startup`, `debate-mun`, `research-paper`. |
| `challengeId` | Tùy chọn. ID v1, tối đa 64 ký tự. |
| `competitionShortCode` | Tùy chọn. Cùng quy tắc với `competitionRef`, giữ hoa thường. |
| `lang`, `theme` | Tùy chọn. `vi`/`en` và `system`/`light`/`dark`. |

[Contract nguồn](../src/contracts/hustlyspace-integration.ts) export `HustlyspaceMetadata`, `CompetitionType`, các enum `COMPETITION_TYPES`, `INTEGRATION_LANGUAGES`, `INTEGRATION_THEMES` và `parseHustlyspaceMetadata(query: Pick<URLSearchParams, "getAll">)`. Parser trả `{ status: "absent" | "invalid" }` hoặc `{ status: "valid", metadata: HustlyspaceMetadata }`.

[Helper nguồn](../src/lib/hustlyspace-integration.ts) export `resolveHustlyspaceNavigation(query: Parameters<typeof parseHustlyspaceMetadata>[0], catalog: readonly Pick<Challenge, "id">[])`. Kết quả gồm status, metadata khi valid, `selectedChallengeId: string | null` và `returnHref: string | null`. Thiếu trường, trường sai hoặc lặp trường đã biết sẽ bỏ metadata. Trường ngoài allowlist, kể cả `returnUrl`, bị bỏ qua. ID hợp lệ và tồn tại được ưu tiên. ID không tồn tại về catalog chung. Nếu không gửi ID, Hackathon có thể chọn `campus-room-pilot` từ catalog; các loại khác về catalog. Status valid có short code tạo `https://www.hustlyspace.com/c/{shortCode}` trên origin cố định. Thiếu short code hoặc metadata invalid sẽ không có link quay lại.

Ví dụ dùng trong server component của `/arena`. Giữ các giá trị lặp để parser phát hiện:

```ts
import { getChallengeRepository } from "@/lib/challenge-repository";
import { resolveHustlyspaceNavigation } from "@/lib/hustlyspace-integration";

type ArenaQuery = Record<string, string | string[] | undefined>;

export async function resolveArenaEntry(searchParams: Promise<ArenaQuery>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.append(key, value);
    else for (const item of value ?? []) params.append(key, item);
  }
  const catalog = getChallengeRepository().listChallenges();
  return resolveHustlyspaceNavigation(params, catalog);
}
```

Phía client có thể truyền query chỉ đọc và catalog v1 đã xác thực. Dùng link quay lại do helper dựng, dưới dạng thao tác người dùng bấm. Metadata ở lớp điều hướng, không chuyển vào AI payload hoặc chèn vào query của catalog endpoints. Contract không yêu cầu login, JWT hoặc dữ liệu cá nhân. Việc đặt deep link trên Hustlyspace là đề xuất. [Tài liệu tích hợp](hustlyspace-integration.md)

## 11. Mock mode và live mode

Cấu hình `AI_MODE` ở server theo mục 2. Mock cho phản hồi mô phỏng, điểm Verdict placeholder và hoạt động không cần khóa. Live gọi provider qua server. Hai mode dùng cùng API v1. Đọc `mode` trên mỗi response thành công và hiện **Simulated AI** khi giá trị là `mock`. Luôn hiện thông báo luyện tập. Client chỉ gọi API ứng dụng, giữ Gemini key và Redis token ngoài bundle, và giữ nguyên lỗi nếu live thất bại.

## 12. Bảo mật và bảo vệ tài nguyên

Body POST tối đa 128 KiB. Giới hạn request, concurrency, duplicate cooldown và ngân sách thêm theo process vẫn áp dụng. Hosted live dùng Upstash Redis để giới hạn request vào và từng lượt gửi provider, kể cả retry, giữa các instance. Thiếu cấu hình hoặc store không khả dụng chặn lượt AI với `503 AI_UNAVAILABLE`. Local Redis đã được kiểm thử bằng hai process và provider stub trong BE-09F; chưa chứng minh hạ tầng Vercel thực tế. Concurrency và chống trùng lặp vẫn theo process. Không dùng session ID làm xác thực.

Khi gặp 429 hoặc 503, giữ snapshot, chặn bấm lặp, hiển thị thời gian chờ nếu có và dùng request ID để chẩn đoán. Phiên live bị chặn không được thay thế bằng mock. [Security](security.md) · [Triển khai](deployment.md)

## 13. Checklist tích hợp Frontend

- [ ] Kết nối catalog và challenge detail, hiện nguồn và rubric cùng trạng thái rỗng/lỗi.
- [ ] Solo Sprint có thời gian, draft, nộp bài và đóng băng đúng snapshot.
- [ ] Session giữ nguyên bốn QuestionResponse, câu trả lời và UTF-16 offsets.
- [ ] Thứ tự War Room đúng và không gọi question sau Answer 4.
- [ ] Verdict chỉ gọi với bốn lượt, scorecard dùng điểm server và hiện practice notice.
- [ ] Hiện đúng evidence observed/missing, highlights, hành động cải thiện và giới hạn.
- [ ] Loading, hủy chờ, rate limit, retry thủ công và khôi phục dữ liệu đã kiểm tra.
- [ ] Deep link hợp lệ, fallback catalog và link quay lại Hustlyspace đã kiểm tra bằng dữ liệu synthetic.
- [ ] Giao diện responsive và có thể hoàn tất flow trên mobile.
- [ ] Chạy full mock E2E qua giao diện, kiểm tra nhãn **Simulated AI** và giữ snapshot khi request lỗi.

## 14. Giới hạn hiện tại

Final Verdict có thể bỏ sót dẫn chứng liên quan. Session là snapshot, chưa xác thực người dùng hay lịch sử. Một số giới hạn theo process. Đã smoke test luồng live trên Vercel. WAF, quota và giới hạn phân tán khi vận hành ở quy mô lớn vẫn cần kiểm chứng. Frontend đã dùng helper deep link. Điểm vào trên website Hustlyspace vẫn là đề xuất. Catalog chỉ có bài mô phỏng; cần BTC cấp quyền trước khi dùng tài liệu contest chính thức.

## 15. Tệp tham chiếu

- [Kiểu API v1](../src/contracts/arena-api.ts), [validator API và session](../src/contracts/arena-validation.ts), [domain types](../src/types/arena.ts).
- [Integration contract](../src/contracts/hustlyspace-integration.ts), [navigation helper](../src/lib/hustlyspace-integration.ts), [challenge repository](../src/lib/challenge-repository.ts), [fixture catalog](../src/data/challenges.ts).
- [Health route](../src/app/api/health/route.ts), [question handler](../src/app/api/arena/question/handler.ts), [verdict handler](../src/app/api/arena/verdict/handler.ts), [evidence resolver](../src/lib/ai/evidence-resolution.ts).
- [Fixtures v1](api-examples.json), [Verdict HTTP fixture](verdict-http-example.json), [E2E Backend](../tests/e2e/backend.test.ts), [integration tests](../tests/hustlyspace-integration.test.tsx).
