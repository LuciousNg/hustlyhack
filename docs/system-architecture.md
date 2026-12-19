# Kiến trúc hệ thống

Sơ đồ luồng trải nghiệm, hệ thống và AI nằm trong [README](../README.md). Prototype Next.js App Router chạy trên Vercel với AI routes trên Node.js. Frontend trên main kết nối API v1 cho catalog, Solo Sprint, War Room và Verdict. Trang /arena xử lý deep link. Vị trí đặt link trên Hustlyspace vẫn là đề xuất.

## Ranh giới và luồng dữ liệu

- **Điều hướng.** Integration Contract kiểm tra metadata, đối chiếu challenge với catalog và dựng URL quay lại từ origin cố định và short code hợp lệ. Metadata được xử lý ở lớp điều hướng riêng với API v1. [Integration Contract](hustlyspace-integration.md)
- **HTTP và catalog.** API Routes kiểm tra kích thước, JSON, session và dẫn chứng. Challenge Repository cung cấp đề, constraints, nguồn và rubric đã xác thực. Provider không nhận rubric do client tự đặt.
- **War Room.** Engine chọn persona và purpose theo thứ tự. Lượt 1 và 3 dùng FAST, lượt 2 và 4 dùng REASONING. Prompt nhận challenge, rubric, submission và lịch sử cần thiết. Adapter gọi Gemini ở chế độ live, đọc JSON rồi chuyển dữ liệu qua evidence resolver và validator trước khi route trả `QuestionResponse`.
- **Final Verdict.** Sau bốn lượt có câu trả lời, Evaluation Engine dùng REASONING để yêu cầu điểm từng criterion và phản hồi. Backend xác thực các trích dẫn và thang điểm, tính weighted total từ rubric chuẩn và trả `VerdictResponse` với thông báo luyện tập. [Evaluation](evaluation.md)
- **Bảo vệ tài nguyên.** Hai Arena POST áp dụng giới hạn đọc body, request window, concurrency và chống trùng theo process. Profile live có Redis dùng bộ đếm admission tại API và bộ đếm lượt gửi tại adapter, gồm retry. Provider và Redis chỉ được gọi từ server ở chế độ tương ứng. [Security](security.md)

## Bằng chứng và triển khai

Evidence resolver dùng văn bản gốc để tính các vị trí UTF-16 và kiểm tra đoạn trích. Validator bảo đảm đoạn trích tồn tại và đúng vị trí. Mức bao phủ của feedback vẫn phụ thuộc đầu ra AI. Mock mode minh họa flow mà không gọi AI thật.

Luồng live đã được kiểm thử qua HTTP cục bộ và qua giao diện prototype trên Vercel. Upstash REST đã được xác minh từ hai tiến trình local với provider stub. Vận hành ở quy mô lớn cần kiểm chứng WAF, quota và khả năng chịu tải của Functions. [API Contract](api-contract.md) · [AI Provider](ai-provider.md) · [Deployment](deployment.md) · [Quy ước phát triển](development-conventions.md)
