# Điểm mạnh của HUSTLY SHADOW-ARENA

Shadow-Arena là đề xuất **ENHANCE** cho Hustlyspace. Trải nghiệm nối khám phá cuộc thi với một phiên luyện tập có cấu trúc, trong đó thí sinh tự làm bài, bảo vệ phương án trước hội đồng AI và nhận hướng cải thiện. Các mục dưới đây bám theo trọng số ở trang 8–9 của [HACK@HUSTLY Booklet](./HACK%40HUSTLY-Booklet.pdf) và định hướng trong [Product Proposal](./PRODUCT%20PROPOSAL_%20HUSTLY%20SHADOW-ARENA.md). Đây là hồ sơ bằng chứng và giới hạn của MVP.

## A. Tính thực tế — 25%

| Lợi thế | Giá trị đối với Hustlyspace | Bằng chứng và trạng thái | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| Một ứng dụng Next.js với Backend theo module | Có thể thử nghiệm bằng một bản triển khai, rồi tái sử dụng catalog, War Room hoặc evaluation trong tích hợp native | Route Node.js, dữ liệu challenge phía server, engine và provider tách khỏi giao diện. Build cục bộ và HTTP regression đã pass. Hai AI route có cấu hình Function 120 giây. | Xác minh Node, Fluid Compute, proxy deadline và quyền truy cập trên môi trường demo Vercel. Đã có smoke test live trên Vercel. WAF, quota và tải thực tế vẫn cần kiểm chứng. [Vercel checklist](./vercel-deployment.md) |
| API v1 độc lập và deep link ẩn danh | Thêm điểm vào từ trang cuộc thi mà không cần xây login hay kho tài khoản mới | Catalog, question và verdict có schema. Helper điều hướng đã kiểm thử với metadata giả lập, catalog và đường quay lại. [API contract](./api-contract.md) · [Integration contract](./hustlyspace-integration.md) | UI đã nối deep link qua /arena. Hustlyspace cần xác nhận route, short code, origin và quyền sử dụng tài liệu. |
| Ngân sách lượt gọi AI có giới hạn | Có cơ sở dự toán mức sử dụng cho một đợt tập và giữ retry trong ngân sách | BE-09F xác minh shared admission và provider budget bằng Upstash Redis thật từ hai process local. Counter áp dụng chung khi gọi đồng thời, qua restart và khi retry. Dùng 31/50 Redis REST request và 0 Gemini call. | Cần xác minh lại Redis, WAF, quota và chi phí trên Vercel. Concurrency và chống trùng vẫn theo process. [Resource protection](./security.md#shared-protection-for-hosted-live) |

**Lộ trình đề xuất trong 1–3 tháng.** Tháng 1 thống nhất metadata, quyền nội dung và tích hợp thử deep link trên Preview bảo vệ. Tháng 2 thử pilot có giới hạn với dữ liệu giả lập hoặc tài liệu được phép; đo hoàn thành phiên, hiểu rubric và lỗi. Tháng 3 đánh giá kết quả pilot cùng Hustlyspace rồi chọn giữ deep link, tích hợp native hoặc dừng mở rộng. [Điều kiện tích hợp](./hustlyspace-integration.md#privacy-and-rollout)

## B. Insight — 20%

| Lợi thế | Giá trị đối với Hustlyspace | Bằng chứng và trạng thái | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| Đặt tổng duyệt sau bước khám phá | Thêm hoạt động chuẩn bị giữa lúc đọc thông tin cuộc thi và quyết định đăng ký | Product owner quan sát trang chi tiết với Register và Find teammates; proposal đặt trải nghiệm tổng duyệt cạnh luồng đó. [Observed routes](./hustlyspace-integration.md#observed-integration-points) | Nhu cầu tổng duyệt và mức độ hữu ích là giả thuyết. Cần phỏng vấn có đồng thuận và quan sát người dùng thử; chưa có số liệu về mức độ phổ biến hoặc tác động. |
| Tái sử dụng tri thức cuộc thi được cấp quyền | Tạo lý do quay lại giữa các mùa và giúp người mới hiểu cách đọc đề, constraints và rubric | Dashboard được báo cáo có guide và Rule items. Catalog hiện phục vụ challenge mô phỏng có nguồn và rubric được gắn nhãn. | Quyền tái sử dụng, phạm vi công bố và chất lượng tài liệu cần BTC xác nhận. MVP chưa sử dụng đề hoặc rubric chính thức của Hustlyspace. |

## C. Tầm nhìn — 20%

| Lợi thế | Giá trị đối với Hustlyspace | Bằng chứng và trạng thái | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| Sponsored Warm-up Arena | Mở khả năng BTC và nhà tài trợ tổ chức buổi tập đồng thương hiệu trước giờ thi | Là hướng B2B ưu tiên trong Product Proposal; nguyên mẫu Backend đã có luồng luyện tập để minh họa. | Cần pilot và xác nhận người trả tiền, quyền nội dung và giá trị tài trợ. Chưa có hợp đồng, doanh thu hay số nhà tài trợ đã xác nhận. |
| Tái khai thác giữa các mùa và bổ sung Dashboard BTC | BTC có thể chọn tài liệu đủ quyền, chuẩn hóa thành challenge rồi dùng lại cho mùa sau | Catalog đã có định danh nguồn và quyền. Tích hợp dashboard và quy trình xuất bản mới là đề xuất. | Cần thiết kế duyệt quyền và quản trị nội dung cùng Hustlyspace. Không chia sẻ bài luyện tập hoặc điểm cá nhân về BTC theo mặc định. |
| Vòng lặp Discover → Practice → Return → Register | Có thể kiểm chứng phòng tập hỗ trợ hành trình tham gia cuộc thi | Deep link và return link đã có helper. KPI đề xuất gồm tỷ lệ bắt đầu/hoàn thành phiên, tập lại, mức hữu ích, lượt quay về trang cuộc thi và tỷ lệ đăng ký sau tập. | Chưa đo conversion. Chỉ dùng số liệu tổng hợp hoặc cơ chế đo đã được duyệt về quyền riêng tư, và phân biệt click quay lại với đăng ký thành công. |

## D. Sáng tạo — 15%

| Lợi thế | Giá trị đối với Hustlyspace | Bằng chứng và trạng thái | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| War Room đa vai trò và follow-up theo câu trả lời | Cho thí sinh thử bảo vệ quyết định trước các góc hỏi của Investor, Skeptic và Technical Judge | Backend duy trì bốn lượt và yêu cầu follow-up Investor sử dụng dẫn chứng từ câu trả lời trước. Kiểm thử local dùng hai câu trả lời khác nhau; BE-09C chạy đủ persona trên Gemini Native. | Từng phiên có thể cho câu hỏi gần nhau về chủ đề. Bài tập vẫn dựa vào chất lượng đầu vào và prompt. |
| Scorecard theo rubric có dẫn chứng và hành động cải thiện | Giúp người dùng tìm lại đoạn làm căn cứ và quyết định phần cần sửa | Verdict có điểm từng tiêu chí, dẫn chứng, highlights và actions; validator kiểm tra trích dẫn và code tính tổng theo trọng số. | Dẫn chứng đúng văn bản vẫn có thể bao phủ chưa đầy đủ. Điểm phục vụ luyện tập và không thay kết quả thi. |

## E. Hiểu sản phẩm — 10%

| Lợi thế | Giá trị đối với Hustlyspace | Bằng chứng và trạng thái | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| Practice with AI cạnh Register và Find teammates | Gắn với thời điểm người dùng đang đánh giá một cuộc thi và cho phép quay lại đúng nơi | Quan sát do product owner cung cấp gồm `/`, `/projects`, `/your-activities`, `/c/{shortCode}`, cùng các đường dẫn đăng ký, pool và dashboard. Helper chỉ dựng link về công khai `/c/{shortCode}`. [Hustlyspace contract](./hustlyspace-integration.md) | Vị trí CTA là đề xuất. Cần BTC xác nhận copy, origin và mã cuộc thi thật trước khi dùng. |
| Hiểu vai trò của Round information và Rules & submissions | Đề xuất xuất bản challenge luyện tập tương thích với cách BTC tổ chức thông tin | Quan sát gồm Guide file, Submission guide và Rule items trên dashboard demo. Định hướng tích hợp giữ hệ thống thi chính độc lập. | Chưa có quyền tương tác dashboard hoặc nhập dữ liệu từ Hustlyspace. Quan sát mô tả luồng, chưa thay cho bằng chứng từ khảo sát người dùng. |

## F. Prototype & AI — 10%

| Lợi thế | Giá trị đối với Hustlyspace | Bằng chứng và trạng thái | Điều kiện và giới hạn |
| --- | --- | --- | --- |
| Luồng AI Backend hoàn chỉnh trên Gemini Native | Cho thử nghiệm có thể lặp lại từ catalog, bốn lượt phản biện đến Verdict qua HTTP | BE-09C tại `7593b4e` hoàn tất local production live với 5 provider calls, 0 retry, 8,882 giây tổng E2E cho năm lượt AI và Verdict hợp lệ. Mock mode có test production riêng và dùng 0 provider calls. | Một phiên chỉ phản ánh phép đo đó. Prototype trên Vercel đã hoàn thành một phiên Live AI qua UI. Kết quả này chưa xác minh WAF, quota hay tích hợp với website Hustlyspace. |
| Tổng điểm và offsets có thể kiểm tra bằng code | Kết quả có thể đối chiếu với rubric và nguyên văn bài làm/thảo luận | Resolver tìm đoạn trích duy nhất, tính UTF-16 offsets và từ chối dẫn chứng sai. BE-08.5U xác thực Verdict qua một lần gọi live và đối chiếu 20/100 bằng phép tính độc lập. | Điểm của phiên kiểm thử là kết quả luyện tập mô phỏng. Validator không chứng minh model đã xem xét hết mọi dẫn chứng. |

Regression tại BE-DOC-02 đạt 130/130 unit và integration tests, 6/6 mục production E2E gồm kiểm tra manifest 120 giây cho hai AI route, cùng lint, typecheck và production build. Các ca deep link nằm trong bộ unit/integration. Các kết quả live và Redis ở trên đến từ checkpoint dùng dữ liệu mô phỏng, không dùng dữ liệu người dùng Hustlyspace. Chưa nghiệm thu tích hợp trên website Hustlyspace hoặc vận hành ở quy mô lớn. [Bàn giao Frontend](backend-handoff.md)
