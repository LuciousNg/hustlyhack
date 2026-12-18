**PRODUCT PROPOSAL**

# **HUSTLY** **SHADOW-ARENA**

**AI WAR ROOM**

*Nơi bạn được thử thách trước khi bị thử thách thật.*

| ĐỊNH VỊ SẢN PHẨM Một đấu trường luyện tập mô phỏng contest bằng AI, khai thác đề bài và tài liệu được BTC cho phép chia sẻ từ các mùa thi trước. Người tham gia được thực hành, đối diện với hội đồng AI phản biện, nhận đánh giá theo rubric và biết mình cần cải thiện gì trước khi bước vào cuộc thi thật. |
| :---- |

**Định hướng chiến lược: ENHANCE**

Tận dụng tài sản hiện có của Hustlyspace — cuộc thi, cộng đồng sinh viên và quan hệ với BTC — để mở rộng giá trị từ “tìm contest” sang “chuẩn bị để thi tốt”.

Tài liệu concept & product direction

Các phần thiết kế, kinh doanh và KPI bên dưới là đề xuất. Để đối chiếu những gì đã triển khai và kiểm thử, xem [Điểm mạnh sản phẩm](product-strengths.md) và [Bàn giao Frontend](backend-handoff.md).

# **1\. Tóm tắt điều hành**

Hustly Shadow-Arena: AI War Room là một lớp sản phẩm mới nằm trong hệ sinh thái Hustlyspace. Sản phẩm biến các đề bài contest thành những phiên luyện tập có cấu trúc: người dùng chọn thử thách, giải quyết bài toán, bảo vệ phương án trước hội đồng AI đa vai trò và nhận báo cáo đánh giá dựa trên rubric.

Ý tưởng được xây dựng từ hai nguồn insight bổ trợ cho nhau: (1) tâm lý bất an và thiếu chuẩn bị của người trẻ trước contest; (2) nguồn tài liệu sau cuộc thi mà BTC có thể đang lưu giữ, nhưng chưa được tái khai thác thành trải nghiệm học tập có hệ thống.

| BIG IDEA Một contest không nên chỉ tạo ra giá trị trong vài tuần diễn ra. Khi được BTC cho phép tái sử dụng đúng cách, đề bài, rubric và kinh nghiệm từ mùa thi cũ có thể trở thành “phòng tập” cho những thí sinh ở mùa tiếp theo. |
| :---- |

# **2\. Insight trung tâm: Nỗi lo trước khi bước vào contest**

Đừng bắt đầu câu chuyện bằng việc “AI có thể chấm bài”. Hãy bắt đầu bằng cảm giác của một sinh viên đang cân nhắc đăng ký contest: họ nhìn thấy cơ hội, muốn thử sức, nhưng không chắc mình có đủ tốt để bước vào.

## **2.1. Tâm lý của người chuẩn bị thi**

| Nỗi lo / rào cản | Biểu hiện thường gặp | Nhu cầu chưa được đáp ứng |
| :---- | :---- | :---- |
| Sợ mình chưa đủ giỏi | Thấy cuộc thi hấp dẫn nhưng nghĩ rằng contest dành cho người có kinh nghiệm hơn. | Một cách kiểm tra mức độ sẵn sàng trước khi đăng ký. |
| Sợ bị đánh giá | Ngại nộp ý tưởng chưa hoàn thiện, sợ bị giám khảo hoặc đồng đội đánh giá thấp. | Không gian thử sai riêng tư, ít áp lực và có phản hồi mang tính xây dựng. |
| Không biết giám khảo muốn gì | Đọc đề bài nhưng không hiểu tiêu chí nào quan trọng, thế nào là một bài làm tốt. | Rubric rõ ràng, ví dụ về tiêu chuẩn và giải thích cách chấm. |
| Không biết bắt đầu từ đâu | Có nhiều tài liệu nhưng không biết nên nghiên cứu, phân tích hay xây dựng phần nào trước. | Lộ trình luyện tập theo từng bước và theo kỹ năng. |
| Không biết điểm yếu nằm ở đâu | Tự xem lại bài làm nhưng khó tự phát hiện lỗ hổng trong logic hoặc giả định. | Một người phản biện có chuyên môn, biết hỏi tiếp và chỉ ra bằng chứng. |
| Áp lực thời gian | Vừa học, vừa làm dự án, vừa chuẩn bị contest; khó dành nhiều tuần để luyện. | Các phiên luyện tập ngắn, có mục tiêu và kết quả cụ thể. |

## **2.2. Insight sâu hơn**

| INSIGHT STATEMENT Người chuẩn bị thi contest không chỉ thiếu kiến thức. Họ thiếu một lần “tổng duyệt” đủ giống thực tế để biết mình sẽ bị hỏi gì, bài làm có lỗ hổng nào và mình cần sửa gì — trước khi kết quả thật bị đem ra đánh giá. |
| :---- |

Vì vậy, sản phẩm không nên hứa hẹn rằng AI sẽ giúp người dùng chắc chắn chiến thắng. Lời hứa đáng tin hơn là: giúp họ bước vào contest với sự chuẩn bị tốt hơn, hiểu rõ điểm mạnh – điểm yếu và giảm những bất ngờ có thể dự đoán.

# **3\. Insight thứ hai: “Kho tài liệu ngủ quên” của BTC**

Sau khi một contest kết thúc, BTC có thể vẫn lưu giữ nhiều tài sản tri thức: đề bài, brief, rubric, tiêu chí chấm, FAQ, hướng dẫn nộp bài, case study, phản hồi tổng hợp, bài làm mẫu được phép công bố và kinh nghiệm tổ chức. Những tài liệu này có thể tiếp tục tạo giá trị sau ngày trao giải — nếu được phân loại, làm sạch, cấp quyền và chuyển hóa phù hợp.

## **3.1. Tài sản BTC có thể đóng góp**

| Loại tài liệu | Giá trị đối với người luyện tập | Cách dùng trong Arena |
| :---- | :---- | :---- |
| Đề bài / Challenge Brief | Biết dạng vấn đề và yêu cầu thực tế. | Tạo challenge có bối cảnh, đầu ra và giới hạn rõ ràng. |
| Rubric / Tiêu chí chấm | Hiểu giám khảo đánh giá theo tiêu chí nào. | Làm khung chấm điểm và giải thích điểm. |
| FAQ / Hướng dẫn | Hiểu luật, phạm vi và yêu cầu nộp bài. | Tạo phần hướng dẫn, kiểm tra lỗi thiếu yêu cầu. |
| Case study / Dữ liệu mẫu | Có chất liệu để phân tích và thực hành. | Tạo bài tập, tình huống và câu hỏi follow-up. |
| Feedback tổng hợp từ giám khảo | Nhận diện lỗi phổ biến của thí sinh. | Tạo checklist lỗi thường gặp và câu hỏi phản biện. |
| Bài làm mẫu được cấp phép | Hình dung chuẩn chất lượng đầu ra. | Làm ví dụ tham khảo, không mặc định dùng làm đáp án duy nhất. |

## **3.2. Giá trị hai chiều cho BTC và thí sinh**

* Với BTC: kéo dài vòng đời tri thức của contest; tăng giá trị tài trợ và truyền thông; tạo hoạt động cộng đồng giữa các mùa; giúp thí sinh hiểu format và chuẩn bị tốt hơn.  
* Với thí sinh: được tiếp cận bài toán gần với thực tế; hiểu rubric; luyện tập với bối cảnh có căn cứ; nhận phản biện dựa trên yêu cầu của contest thay vì lời khuyên chung chung.  
* Với Hustlyspace: tạo khác biệt so với một trang listing contest; tăng lý do quay lại; xây dựng quan hệ đối tác với BTC và hình thành thư viện challenge có cấu trúc.

| NGUYÊN TẮC QUAN TRỌNG Không mặc định mọi tài liệu BTC đều được phép đưa lên nền tảng hoặc dùng để huấn luyện AI. Hustlyspace cần sự đồng ý rõ ràng về quyền sử dụng, phạm vi hiển thị, thời hạn, dữ liệu được phép xử lý và việc có/không dùng tài liệu để cải thiện mô hình (Như Kaggle thì thường contest kết thúc thì đề bài, data và rubik chấm điểm vẫn còn ở đó). |
| :---- |

# **4\. Giải pháp: Shadow-Arena \+ AI War Room**

Shadow-Arena là không gian mô phỏng contest. AI War Room là cơ chế phản biện và đánh giá nằm bên trong không gian đó. Hai phần tạo thành một hành trình duy nhất, không phải hai sản phẩm tách rời.

| Thành phần | Vai trò | Đầu ra |
| :---- | :---- | :---- |
| Shadow Challenge | Kho thử thách từ contest cũ được cấp quyền và đề mô phỏng. | Đề bài, bối cảnh, thời gian, đầu ra yêu cầu. |
| Solo Sprint | Cho người dùng làm bài trong điều kiện có giới hạn. | Bài làm / câu trả lời / file nộp. |
| AI War Room | Hội đồng AI chất vấn và phản biện dựa trên bài làm. | Câu hỏi, câu trả lời, phản biện nhiều lượt. |
| Rubric Evaluation | Đánh giá theo tiêu chí được BTC cung cấp hoặc được xây dựng có giải thích. | Điểm theo tiêu chí và bằng chứng. |
| After-Action Report | Tổng hợp hiệu suất và hướng cải thiện. | Điểm mạnh, điểm yếu, lỗi trọng yếu, next steps. |
| Readiness Record | Lưu tiến bộ qua nhiều lần luyện tập. | Lịch sử luyện tập và mức độ sẵn sàng theo kỹ năng. |

# **5\. Trải nghiệm sản phẩm: Một phiên Shadow-Arena**

**Bước 1 — Discover:** Người dùng vào Arena, chọn lĩnh vực, cấp độ và mục tiêu luyện tập.

**Bước 2 — Choose a Challenge:** Chọn challenge từ contest cũ đã được BTC cho phép tái sử dụng, hoặc challenge mô phỏng do AI tạo.

**Bước 3 — Understand the Brief:** Đọc bối cảnh, yêu cầu đầu ra, giới hạn, rubric và thời gian. AI có thể giải thích thuật ngữ nhưng không làm thay bài.

**Bước 4 — Solo Sprint:** Người dùng tự giải quyết đề bài trong khoảng thời gian phù hợp; có thể nộp câu trả lời, slide, file hoặc nội dung văn bản.

**Bước 5 — Enter the War Room:** AI phân tích bài làm và bắt đầu phiên phản biện nhiều lượt.

**Bước 6 — Cross-examination:** Người dùng trả lời chất vấn. AI hỏi tiếp dựa trên nội dung đã trả lời, phát hiện giả định yếu và yêu cầu bằng chứng.

**Bước 7 — Final Verdict:** Hệ thống tổng hợp đánh giá theo rubric, giải thích điểm bằng dẫn chứng và nêu giới hạn đánh giá.

**Bước 8 — Improve:** Người dùng nhận lộ trình luyện tập tiếp theo và có thể làm lại để so sánh tiến bộ.

# **6\. AI War Room: Hội đồng phản biện đa vai trò**

AI War Room mô phỏng nhiều góc nhìn thường xuất hiện trong một buổi pitching hoặc vòng đánh giá. Mỗi persona có nhiệm vụ riêng, nhưng tất cả phải bám vào đề bài, rubric và nội dung người dùng nộp.

| AI Persona | Góc nhìn | Ví dụ câu hỏi |
| :---- | :---- | :---- |
| The Investor | Mô hình kinh doanh, tài chính, tăng trưởng, rủi ro. | Giả định doanh thu và chi phí thu hút khách hàng dựa trên dữ liệu nào? |
| The Strategist | Thị trường, định vị, đối thủ, lợi thế cạnh tranh. | Vì sao khách hàng chọn giải pháp này thay vì lựa chọn hiện tại? |
| The Technical Judge | Tính khả thi, kiến trúc, dữ liệu, khả năng triển khai. | Bạn sẽ kiểm chứng tính khả thi của giải pháp trong phạm vi thời gian contest thế nào? |
| The Skeptic | Logic, giả định, bằng chứng, mâu thuẫn. | Bằng chứng nào hỗ trợ kết luận quan trọng nhất của bạn? |
| The Customer | Nhu cầu, trải nghiệm, mức độ hữu ích. | Điều gì khiến người dùng thực sự thay đổi hành vi để sử dụng sản phẩm? |

## **6.1. Cách để AI phản biện có chiều sâu**

* Đọc và trích xuất yêu cầu từ challenge brief và rubric trước khi đánh giá.  
* Nhận diện các claim, giả định và quyết định quan trọng trong bài làm.  
* Đặt câu hỏi gắn với một claim cụ thể; tránh hỏi chung chung hoặc lặp lại.  
* Dựa trên câu trả lời mới để hỏi tiếp, yêu cầu làm rõ hoặc đưa ra phản ví dụ.  
* Ghi lại bằng chứng: đoạn nội dung, câu trả lời hoặc phần còn thiếu làm cơ sở cho nhận xét.  
* Tách bạch điều AI quan sát được, điều AI suy luận và điều chưa đủ dữ liệu để kết luận.

## **6.2. Cơ chế chấm điểm**

Rubric của BTC được ưu tiên khi có quyền sử dụng và đủ rõ ràng. Nếu không có rubric, hệ thống phải gắn nhãn đây là rubric tham chiếu do Hustlyspace xây dựng, không được trình bày như tiêu chí chính thức của BTC. Điểm số cần kèm mô tả mức đạt, dẫn chứng và độ tin cậy.

# **7\. Báo cáo sau phiên luyện tập**

Một báo cáo tốt không chỉ nói “bạn được 76/100”, mà phải giúp người dùng biết bước tiếp theo nên làm gì.

| Phần báo cáo | Nội dung |
| :---- | :---- |
| Overall Summary | Tóm tắt mức độ đáp ứng đề bài và những vấn đề lớn nhất. |
| Rubric Scorecard | Điểm từng tiêu chí, trọng số, mô tả mức đạt và dẫn chứng. |
| Strongest Arguments | Những lập luận có căn cứ và câu trả lời tốt. |
| Critical Gaps | Lỗ hổng logic, giả định chưa chứng minh, yêu cầu chưa đáp ứng. |
| War Room Transcript | Câu hỏi và câu trả lời quan trọng trong phiên phản biện. |
| Next Practice Plan | 3–5 hành động cụ thể, ưu tiên theo tác động và độ cấp thiết. |
| Readiness Record | Lịch sử phiên luyện tập và tiến bộ theo từng kỹ năng. |

# **8\. Nguồn dữ liệu và quy trình hợp tác với BTC**

## **8.1. Quy trình tiếp nhận tài liệu**

1. BTC đăng ký tham gia chương trình Content Partner hoặc được Hustlyspace mời hợp tác.  
2. Hai bên thống nhất quyền sử dụng: loại tài liệu, mục đích, phạm vi người xem, thời hạn và quyền rút lại.  
3. BTC tải lên đề bài, rubric, hướng dẫn, FAQ và tài liệu bổ trợ.  
4. Hustlyspace kiểm tra quyền, loại bỏ dữ liệu cá nhân/nhạy cảm không cần thiết và phân loại tài liệu.  
5. Hệ thống trích xuất cấu trúc: bối cảnh, yêu cầu, tiêu chí, trọng số, giới hạn, đầu ra.  
6. BTC hoặc người được ủy quyền duyệt challenge trước khi xuất bản.  
7. Challenge được đưa vào Arena với nhãn nguồn và phạm vi sử dụng rõ ràng.

## **8.2. Những dữ liệu nên ưu tiên**

* Challenge brief và rubric chính thức.  
* FAQ và hướng dẫn thí sinh.  
* Feedback tổng hợp, đã ẩn danh và được phép chia sẻ.  
* Ví dụ bài làm hoặc bài thắng giải khi có giấy phép rõ ràng.  
* Các lỗi phổ biến hoặc lưu ý từ ban chuyên môn.

## **8.3. Cơ chế bảo vệ BTC và thí sinh**

* Không công khai tài liệu nội bộ nếu BTC chưa cho phép.  
* Không đưa bài làm của thí sinh cũ lên làm dữ liệu mẫu nếu chưa có quyền.  
* Không dùng tài liệu có bản quyền để huấn luyện mô hình nền nếu thỏa thuận chỉ cho phép dùng để tạo challenge.  
* Ẩn danh thông tin cá nhân và thông tin chấm thi không được phép công bố.  
* Cho BTC quyền xem trước, chỉnh sửa, tạm ẩn hoặc rút challenge.  
* Hiển thị rõ nguồn challenge: official partner content, public material hoặc AI-generated simulation.

# **9\. Giá trị cho các bên liên quan**

| Đối tượng | Giá trị chính |
| :---- | :---- |
| Sinh viên / thí sinh | Được tổng duyệt trước contest; giảm bất ngờ; biết điểm yếu và có kế hoạch cải thiện. |
| BTC | Tái khai thác tri thức của mùa thi cũ; duy trì cộng đồng giữa các mùa; giúp thí sinh hiểu format và chuẩn bị. |
| Hustlyspace | Tăng tần suất quay lại; tạo khác biệt; tăng quan hệ đối tác; mở rộng dữ liệu challenge có cấu trúc. |
| Trường / CLB / mentor | Có công cụ tổ chức buổi luyện tập, theo dõi kỹ năng và chuẩn bị đội thi. |

# **10\. Định hướng kinh doanh & Bài toán vận hành (Hustly Shadow-Arena)**

**Nguyên tắc cốt lõi:** *Phòng tập AI (Shadow-Arena) dùng để hút người dùng và nâng chất lượng thí sinh; Cuộc thi chính và các giải đấu có tài trợ mới là nơi tạo ra doanh thu B2B.* Giai đoạn đầu ưu tiên chứng minh tỷ lệ chuyển đổi từ "người tập thử" sang "thí sinh đăng ký giải thật" trước khi triển khai thu phí phức tạp.

## **10.1. Thứ tự ưu tiên nguồn thu (Từ dễ đến bền vững)**

| Phân khúc | Mô hình & Sản phẩm | Vì sao họ sẵn sàng trả tiền? | Mức ưu tiên |
| :---- | :---- | :---- | :---- |
| **1\. BTC giải lớn & Doanh nghiệp tài trợ** *(Sponsored Warm-up)* | **Gói Official Warm-up Arena:** Tạo phòng tập mô phỏng chính thức 1–2 tuần trước giờ G; tài trợ giải thưởng thử thách và đồng thương hiệu. | Thay vì đốt ngân sách quảng cáo kéo thí sinh đại trà nhưng vòng 1 nhiều bài kém chất lượng, doanh nghiệp thu hút đúng thí sinh hiểu format, nâng chất lượng bài nộp và tăng độ phủ thương hiệu tự nhiên. | **Ưu tiên số 1** *(Ngắn hạn 3–6 tháng)* |
| **2\. Sinh viên / Thí sinh** *(B2C Freemium)* | **Miễn phí:** Luyện tập các challenge công khai với số lượt War Room giới hạn/tháng. **Gói Pro:** Mở khóa lượt tập không giới hạn, báo cáo phân tích sâu và lộ trình cải thiện qua nhiều mùa. | Chỉ thu phí với nhóm thí sinh có nhu cầu luyện thi cường độ cao ở nhiều giải lớn; giữ rào cản bằng 0 cho sinh viên mới để duy trì vòng lặp tăng trưởng. | **Ưu tiên số 2** *(Tạo phễu & bù chi phí AI)* |
| **3\. Trường ĐH / CLB / Mentor** *(B2B Campus)* | **Campus Sandbox:** Không gian luyện tập riêng theo ngành và dashboard theo dõi tiến độ chuẩn bị của các đội thi đại diện trường/CLB. | Giúp CLB/giảng viên chuẩn hóa quy trình luyện đội tuyển trước các giải quốc gia/quốc tế thay vì hướng dẫn thủ công. | **Ưu tiên số 3** *(Trung hạn)* |

## **10.2. Nguyên tắc về Tuyển dụng & Dữ liệu**

* **Không bán dữ liệu thí sinh hay điểm thi thử cho HR.** Nhà tuyển dụng quan tâm đến **kết quả thực chiến tại Cuộc thi chính** (Top Finalists/Winners và sản phẩm thật), không phải điểm luyện tập trong phòng tập.  
* Ở giai đoạn sau (6+ tháng), nếu mở tính năng **Kết nối cơ hội nghề nghiệp** từ kết quả các cuộc thi chính (như *Fast-track Interview* cho thí sinh đạt top), việc chia sẻ hồ sơ và sản phẩm bắt buộc phải dựa trên **sự đồng ý chủ động (opt-in)** của người dùng.

## **10.3. Tính khả thi chi phí AI (Unit Economics)**

Để tránh "đốt tiền" khi cho sinh viên tập miễn phí, hệ thống áp dụng **2 cơ chế tối ưu chi phí**:

8. **Parse tài liệu 1 lần duy nhất:** Đề bài, rubric và bài mẫu của mỗi cuộc thi chỉ được AI chuẩn hóa thành cấu trúc dữ liệu một lần khi BTC tải lên, kết hợp **Prompt Caching** để giảm chi phí đọc lại ngữ cảnh ở các lượt sau.  
9. **Model Routing (Phân tầng model):** Dùng model tốc độ cao, chi phí thấp cho phần giải thích đề và hỏi đáp nhanh; chỉ dùng model suy luận sâu cho bước phản biện trọng tâm và chấm Rubric cuối phiên.

Nhờ đó, chi phí AI cho mỗi phiên luyện tập được kiểm soát ở mức rất thấp, hoàn toàn khả thi để vận hành mô hình Freemium trước khi doanh thu B2B từ các mùa giải tài trợ bù đắp toàn bộ chi phí hạ tầng.

## **10.4. Lộ trình 6 tháng (Từ MVP đến Thương mại hóa)**

* **Tháng 1–2 (Validation):** Hợp tác với 5–10 BTC thân thiết để đưa đề thi mùa cũ lên Shadow-Arena; đo tỷ lệ hoàn thành phiên tập và tỷ lệ thí sinh tự tin bấm đăng ký giải mới.  
* **Tháng 3–4 (Integration):** Gắn **Readiness Record** vào luồng tìm đồng đội (/pool) hiện có trên Hustlyspace để giải quyết bài toán ghép đội chéo ngành.  
* **Tháng 5–6 (Monetization):** Triển khai 2–3 gói **Official Warm-up Arena** thí điểm cho các cuộc thi có doanh nghiệp tài trợ, đồng thời thử nghiệm gói **B2C Pro** cho mùa cao điểm thi sinh viên.

# **11\. Phạm vi MVP và prototype**

| Màn hình / chức năng | Nội dung cần thể hiện | Ưu tiên |
| :---- | :---- | :---- |
| Arena Home | Danh sách challenge, lĩnh vực, độ khó, nguồn tài liệu. | Must-have |
| Challenge Detail | Brief, rubric, thời gian, quyền/nguồn tài liệu. | Must-have |
| Solo Sprint | Timer, hướng dẫn, vùng nhập bài hoặc tải file. | Must-have |
| War Room | 3 persona đầu tiên, hội thoại nhiều lượt, câu hỏi bám bài làm. | Must-have |
| Final Verdict | Điểm rubric, bằng chứng, điểm mạnh/yếu, giới hạn đánh giá. | Must-have |
| Practice History | Lưu kết quả và so sánh các lần luyện tập. | Should-have |
| Readiness Badge | Ghi nhận tiến bộ có điều kiện, không phải chứng chỉ chính thức. | Should-have |
| BTC Portal | Tải tài liệu, cấu hình rubric, duyệt challenge. | Later / demo mock |

## **11.1. Kịch bản demo đề xuất**

10. Chọn một challenge contest cũ có đề bài và rubric được phép sử dụng.  
11. Người dùng đọc brief và làm một phần bài trong 5–10 phút demo.  
12. Nộp câu trả lời vào War Room.  
13. The Investor hoặc The Skeptic đặt câu hỏi có trích dẫn một giả định trong bài.  
14. Người dùng trả lời; AI hỏi tiếp dựa trên câu trả lời đó.  
15. Kết thúc phiên, hệ thống đưa ra scorecard có dẫn chứng và ba hành động cải thiện.

Đối với prototype, có thể giới hạn ở một lĩnh vực và một challenge mẫu để đảm bảo chất lượng. Một phiên phản biện sâu, có căn cứ sẽ thuyết phục hơn nhiều persona nhưng chỉ hỏi những câu chung chung.

# **12\. KPI và cách kiểm chứng giả thuyết**

| Giả thuyết | Cách kiểm chứng | Chỉ số gợi ý |
| :---- | :---- | :---- |
| Người chuẩn bị contest có nhu cầu tổng duyệt. | Phỏng vấn thí sinh đã thi và sắp thi; cho họ dùng thử một challenge. | Tỷ lệ bắt đầu và hoàn thành phiên. |
| Phản biện AI tạo giá trị hơn chatbot hỏi đáp chung. | So sánh phản hồi War Room với phản hồi chatbot thông thường. | Đánh giá mức hữu ích; tỷ lệ người dùng sửa bài sau feedback. |
| Tài liệu contest cũ có thể tái khai thác. | Khảo sát 5–10 BTC; kiểm kê tài liệu và quyền sử dụng. | Số BTC đồng ý thử nghiệm; số challenge đủ điều kiện xuất bản. |
| Người dùng quay lại để cải thiện. | Theo dõi nhóm người dùng làm từ hai phiên trở lên. | Repeat Practice Rate; cải thiện rubric qua các lần. |
| BTC thấy lợi ích khi kéo dài vòng đời contest. | Thử nghiệm một challenge đồng thương hiệu. | Số lượt tham gia, mức hài lòng BTC, ý định tiếp tục hợp tác. |

Các KPI trên là đề xuất đo lường, chưa phải kết quả thực tế. Không nên đưa ra cam kết tăng trưởng trước khi có dữ liệu thử nghiệm.

# **13\. Rủi ro và phương án giảm thiểu**

| Rủi ro | Hệ quả | Giảm thiểu |
| :---- | :---- | :---- |
| Thiếu quyền sử dụng tài liệu | Tranh chấp bản quyền hoặc mất niềm tin BTC. | Chỉ dùng tài liệu có quyền rõ; lưu trạng thái cấp phép và nguồn. |
| Rubric không đầy đủ | AI chấm sai trọng tâm. | Bổ sung rubric tham chiếu và gắn nhãn; cho BTC duyệt. |
| AI đánh giá thiếu nhất quán | Người dùng mất niềm tin vào điểm số. | Rubric có mô tả mức điểm, dẫn chứng, hiệu chỉnh trên bộ bài mẫu. |
| AI bịa ra nhận xét | Feedback gây hiểu lầm hoặc bất công. | Yêu cầu trích dẫn bằng chứng; cho phép đánh dấu nhận xét không phù hợp. |
| Người dùng quá tập trung vào điểm | Học để đạt điểm thay vì cải thiện năng lực. | Ưu tiên actionable feedback, theo dõi tiến bộ và giải thích giới hạn điểm. |
| Challenge cũ không còn phù hợp | Luyện tập lệch với contest hiện tại. | Ghi rõ năm/mùa thi, bối cảnh; cập nhật hoặc tạo biến thể mô phỏng. |

# **14\. Định vị và thông điệp truyền thông**

| TAGLINE Don't just compete. Train, challenge, and prove yourself. |
| :---- |

Thông điệp tiếng Việt:

**“Đừng đợi đến cuộc thi thật mới biết mình còn thiếu gì.”**

Hustly Shadow-Arena: AI War Room mang đến một lần tổng duyệt trước cuộc thi thật: luyện trên đề bài có bối cảnh, đối diện những câu hỏi khó, nhận phản hồi có căn cứ và bước vào contest với sự chuẩn bị tốt hơn.

# **15\. Kết luận và đề xuất hướng đi**

Nên phát triển Shadow-Arena và AI War Room như một giải pháp Enhance cho Hustlyspace. Điểm khởi đầu không phải là xây một hệ thống AI thật lớn, mà là chứng minh một trải nghiệm có giá trị: một thí sinh dùng tài liệu contest được phép chia sẻ, làm một thử thách, bị chất vấn có chiều sâu và nhận được một báo cáo khiến họ biết chính xác cần cải thiện gì.

| PRODUCT THESIS Hustlyspace có thể biến tri thức từ các contest đã qua thành cơ hội chuẩn bị cho những contest sắp tới. Shadow-Arena tạo sân tập; AI War Room tạo áp lực phản biện; rubric và tài liệu BTC tạo độ tin cậy; báo cáo sau phiên biến trải nghiệm thành tiến bộ. |
| :---- |

# **Phụ lục: Câu hỏi cần xác minh trước khi pitch**

* Trong danh sách contest cũ, bao nhiêu cuộc thi còn đủ đề bài, rubric và tài liệu để chuyển thành challenge?  
* BTC nào sẵn sàng cấp quyền dùng tài liệu cho mục đích luyện tập? Có giới hạn gì về thời hạn, đối tượng và hình thức hiển thị?  
* Thí sinh sắp thi thực sự lo nhất điều gì: thiếu kiến thức, không hiểu rubric, sợ phản biện hay không biết cách trình bày?  
* Có thể xin rubric chính thức và feedback tổng hợp đã ẩn danh từ BTC không?  
* Một phiên War Room có giá trị nhất ở dạng nào: text Q\&A, upload slide, pitch bằng giọng nói hay kết hợp?  
* Làm thế nào đánh giá chất lượng AI bằng bộ bài mẫu và người chấm có chuyên môn?
