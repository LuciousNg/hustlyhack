# Kiến trúc hệ thống

Hai sơ đồ tổng quan nằm trong [README](../README.md). Backend là một ứng dụng Next.js App Router có AI routes chạy trên Node.js. Vercel là nền tảng triển khai dự kiến. Frontend hiện cung cấp trang chủ và Arena khung. Luồng nghiệp vụ đã kiểm thử qua API. Việc nối UI và đặt deep link trên Hustlyspace đang chờ tích hợp.

## Ranh giới và luồng dữ liệu

- **Điều hướng.** Integration Contract kiểm tra metadata, đối chiếu challenge với catalog và dựng URL quay lại từ origin cố định và short code hợp lệ. Metadata được xử lý ở lớp điều hướng riêng với API v1. [Integration Contract](hustlyspace-integration.md)
- **HTTP và catalog.** API Routes kiểm tra kích thước, JSON, session và dẫn chứng. Challenge Repository cung cấp đề, constraints, nguồn và rubric đã xác thực. Provider không nhận rubric do client tự đặt.
- **War Room.** Engine chọn persona và purpose theo thứ tự. Lượt 1 và 3 dùng FAST, lượt 2 và 4 dùng REASONING. Prompt nhận challenge, rubric, submission và lịch sử cần thiết. Adapter gọi Gemini ở chế độ live, đọc JSON rồi chuyển dữ liệu qua evidence resolver và validator trước khi route trả `QuestionResponse`.
- **Final Verdict.** Sau bốn lượt có câu trả lời, Evaluation Engine dùng REASONING để yêu cầu điểm từng criterion và phản hồi. Backend xác thực các trích dẫn và thang điểm, tính weighted total từ rubric chuẩn và trả `VerdictResponse` với thông báo luyện tập. [Evaluation](evaluation.md)
- **Bảo vệ tài nguyên.** Hai Arena POST áp dụng giới hạn đọc body, request window, concurrency và chống trùng theo process. Profile live có Redis dùng bộ đếm admission tại API và bộ đếm lượt gửi tại adapter, gồm retry. Provider và Redis chỉ được gọi từ server ở chế độ tương ứng. [Security](security.md)

## Bằng chứng và triển khai

Evidence resolver dùng văn bản gốc để tính các vị trí UTF-16 và kiểm tra đoạn trích. Validator bảo đảm đoạn trích tồn tại và đúng vị trí. Mức bao phủ của feedback vẫn phụ thuộc đầu ra AI. Mock mode minh họa flow mà không gọi AI thật.

Luồng live đã được kiểm thử qua HTTP cục bộ trên production build. Upstash REST đã được xác minh từ hai tiến trình local với provider stub. Việc mở public live cần kiểm chứng WAF, quota và môi trường Function thực tế. [API Contract](api-contract.md) · [AI Provider](ai-provider.md) · [Deployment](deployment.md) · [Quy ước phát triển](development-conventions.md)
