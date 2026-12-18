# Bộ Công Cụ Thẩm Định E-HSDT Đấu Thầu Quốc Gia (`vn-ebidding-muasamcong-toolkit`)

Bộ công cụ chuyên dụng hỗ trợ nhà thầu và tổ chuyên gia rà soát, thẩm định **Hồ sơ dự thầu qua mạng (E-HSDT)** trên Hệ thống mạng đấu thầu quốc gia (`muasamcong.mpi.gov.vn`) theo **Luật Đấu thầu số 22/2023/QH15** và **Nghị định 24/2024/NĐ-CP**.

## Tính năng chính

1. **Thẩm định điều kiện tiên quyết & năng lực E-HSDT (`scripts/ebidding_evaluator.py`)**:
   - Kiểm tra tư cách hợp lệ trên `muasamcong.mpi.gov.vn`, chữ ký số, nghĩa vụ thuế.
   - Đối chiếu thời gian có hiệu lực E-HSDT, giá trị và thời hạn bảo đảm dự thầu (`>= hiệu lực E-HSDT + 30 ngày`).
   - Đánh giá doanh thu bình quân hằng năm, nguồn lực tài chính (vốn lưu động), hợp đồng tương tự, nhân sự chủ chốt và thiết bị chủ yếu.
   - Xuất kết luận rõ ràng **GO / NO-GO** (dạng văn bản hoặc `--json`).

2. **Tính toán bảo lãnh & phân tích giá dự thầu (`scripts/bid_bond_calculator.ts`)**:
   - Tính khung bảo đảm dự thầu (`1% - 3%` giá gói thầu) và bảo đảm thực hiện hợp đồng (`2% - 10%` giá hợp đồng).
   - Xử lý thư giảm giá điện tử theo tỷ lệ `%` để tính giá dự thầu hiệu lực sau giảm giá.
   - Gắn cờ cảnh báo nếu giá dự thầu thấp bất thường (`< 80%` giá gói thầu) hoặc đơn giá hạng mục lệch `>= 20%` so với dự toán.

3. **Xuất danh mục rà soát đóng thầu & biên bản NĐ 30/2020 (`scripts/ehsdt_checklist_exporter.js`)**:
   - Tạo bảng kiểm tra trước thời điểm đóng thầu (Pre-Submission Gate).
   - Hỗ trợ xuất biên bản rà soát dạng HTML chuẩn thể thức văn bản hành chính theo **Nghị định 30/2020/NĐ-CP** (`--output-html`).

## Cấu trúc thư mục

- `assets/icon.svg`: Biểu tượng nhận diện bộ công cụ.
- `references/`: Tài liệu nghiệp vụ quy tắc kiểm tra E-HSDT, bảo lãnh và hợp đồng tương tự.
- `scripts/`: Các kịch bản thực thi bằng Python 3.12, TypeScript (Node 26 ESM), Node.js, Bash và PowerShell.
- `skills/vn-ebidding-muasamcong-toolkit/SKILL.md`: Hướng dẫn kích hoạt kỹ năng cho tác tử AI.
- `templates/`: Dữ liệu mẫu (`sample-ehsdt-package.json`) và mẫu biên bản NĐ 30/2020 (`bien-ban-ra-soat-thau-nd30.html`).

## Hướng dẫn sử dụng nhanh

### 1. Thẩm định hồ sơ E-HSDT (Python 3.12+)

```bash
python scripts/ebidding_evaluator.py templates/sample-ehsdt-package.json
```

### 2. Tính bảo đảm dự thầu & phân tích giảm giá (Node.js 26+)

```bash
node scripts/bid_bond_calculator.ts --package-price 5000000000 --bid-price 4750000000 --validity-days 90
```

### 3. Xuất danh mục rà soát & biên bản NĐ 30/2020

```bash
node scripts/ehsdt_checklist_exporter.js templates/sample-ehsdt-package.json --output-html out/bien-ban-nd30.html
```

### 4. Chạy trọn bộ trên Linux/macOS hoặc Windows PowerShell

```bash
bash scripts/run_ebidding.sh templates/sample-ehsdt-package.json
```

```powershell
.\scripts\Invoke-EbiddingToolkit.ps1 -InputJson .\templates\sample-ehsdt-package.json
```

## Lưu ý pháp lý

Bộ công cụ phục vụ rà soát kỹ thuật và chuẩn hóa hồ sơ nội bộ trước khi nộp thầu trên `muasamcong.mpi.gov.vn`. Khi áp dụng cho từng gói thầu thực tế, cần đối chiếu trực tiếp với yêu cầu cụ thể trong **E-HSMT** đã phát hành.

## Giấy phép

Phát hành theo giấy phép MIT - Bản quyền (c) 2026 VBC.
