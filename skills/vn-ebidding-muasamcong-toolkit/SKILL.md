---
name: vn-ebidding-muasamcong-toolkit
description: Thẩm định hồ sơ dự thầu qua mạng (E-HSDT) trên muasamcong.mpi.gov.vn, tính bảo lãnh dự thầu (1%-3%), năng lực tài chính, hợp đồng tương tự và rà soát theo Luật Đấu thầu 22/2023/QH15 & NĐ 24/2024/NĐ-CP.
---

# Hướng Dẫn Nghiệp Vụ Thẩm Định E-HSDT (`vn-ebidding-muasamcong-toolkit`)

Sử dụng kỹ năng này khi người dùng cần kiểm tra tính hợp lệ của hồ sơ dự thầu qua mạng (E-HSDT) trên Hệ thống mạng đấu thầu quốc gia (`muasamcong.mpi.gov.vn`), tính toán bảo lãnh dự thầu/thực hiện hợp đồng, xử lý thư giảm giá, kiểm tra đơn giá bất thường hoặc lập biên bản rà soát trước giờ đóng thầu.

## 1. Quy trình thẩm định chuẩn (4 bước)

1. **Thu thập thông số E-HSMT & E-HSDT**:
   - Đọc dữ liệu gói thầu theo cấu trúc [sample-ehsdt-package.json](templates/sample-ehsdt-package.json) (hoặc trích xuất từ thông tin người dùng cung cấp: giá gói thầu, giá dự thầu, thời gian có hiệu lực E-HSDT, bảo đảm dự thầu, doanh thu 3 năm, vốn lưu động, hợp đồng tương tự, nhân sự/thiết bị).
2. **Chạy thẩm định điều kiện tiên quyết & năng lực (`GO / NO-GO`)**:
   - Thực thi `scripts/ebidding_evaluator.py` để kiểm tra toàn bộ tiêu chí:
     - Tư cách hợp lệ trên `muasamcong.mpi.gov.vn`, chữ ký số, nghĩa vụ thuế.
     - Hiệu lực E-HSDT và hiệu lực bảo đảm dự thầu (`>= hiệu lực E-HSDT + 30 ngày`).
     - Doanh thu bình quân, nguồn lực tài chính, hợp đồng tương tự (hoàn thành `>= 80%`), nhân sự chủ chốt và thiết bị chủ yếu.
3. **Tính toán bảo lãnh & phân tích giá dự thầu**:
   - Thực thi `scripts/bid_bond_calculator.ts` với `--package-price`, `--bid-price`, `--validity-days` (và `--discount-percent`, `--items-file` nếu có) để xác định:
     - Khung bảo đảm dự thầu `1% - 3%` giá gói thầu.
     - Khung bảo đảm thực hiện hợp đồng `2% - 10%` giá hợp đồng sau giảm giá (cảnh báo nếu giá `< 80%` giá gói thầu).
     - Cảnh báo các hạng mục có đơn giá lệch `>= 20%` so với dự toán.
4. **Xuất danh mục đóng thầu & biên bản rà soát NĐ 30/2020**:
   - Thực thi `scripts/ehsdt_checklist_exporter.js` để in bảng kiểm tra tổng hợp hoặc xuất file HTML theo mẫu [bien-ban-ra-soat-thau-nd30.html](templates/bien-ban-ra-soat-thau-nd30.html).

## 2. Tài liệu tham chiếu nghiệp vụ

- [luat-dau-thau-ehsdt-checklist.md](references/luat-dau-thau-ehsdt-checklist.md): Danh mục điều kiện tiên quyết, năng lực tài chính, kinh nghiệm và rà soát trước giờ đóng thầu.
- [quy-tac-bao-lanh-va-hop-dong-tuong-tu.md](references/quy-tac-bao-lanh-va-hop-dong-tuong-tu.md): Quy tắc tính bảo đảm dự thầu, bảo đảm thực hiện hợp đồng, thư giảm giá và đánh giá liên danh.

## 3. Nguyên tắc báo cáo kết quả

- Luôn nêu rõ kết luận **GO** hoặc **NO-GO** kèm danh sách chi tiết từng tiêu chí đạt/không đạt.
- Nếu phát hiện thiếu hụt (ví dụ thiếu ngày hiệu lực bảo lãnh, thiếu giá trị hợp đồng tương tự hoặc đơn giá lệch `>= 20%`), phải chỉ rõ mức chênh lệch cụ thể và hướng khắc phục trước thời điểm đóng thầu.
- Không suy đoán số liệu không có trong hồ sơ đầu vào; mọi giá trị mẫu phải dùng dữ liệu giả lập hợp lệ (`CONG TY TNHH MAU VBC`, `0100000000`).
