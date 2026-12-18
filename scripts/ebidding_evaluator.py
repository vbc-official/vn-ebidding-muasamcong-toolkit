#!/usr/bin/env python3
"""Thẩm định điều kiện tiên quyết và năng lực E-HSDT theo Luật Đấu thầu 22/2023/QH15 & NĐ 24/2024/NĐ-CP."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


def format_vnd(amount: float | int) -> str:
    """Định dạng số tiền VNĐ có dấu phân cách hàng nghìn."""
    return f"{int(round(amount)):,}".replace(",", ".") + " VNĐ"


def evaluate_ehsdt(data: dict[str, Any]) -> dict[str, Any]:
    """Đánh giá toàn diện tính hợp lệ, năng lực tài chính, hợp đồng tương tự và nhân sự/thiết bị."""
    pkg = data.get("package_info", {})
    bidder = data.get("bidder", {})
    req = data.get("requirements", {})
    sub = data.get("submission", {})

    checks: list[dict[str, Any]] = []

    def add_check(code: str, name: str, passed: bool, required: str, actual: str, note: str = "") -> None:
        checks.append(
            {
                "code": code,
                "name": name,
                "passed": bool(passed),
                "status": "ĐẠT" if passed else "KHÔNG ĐẠT",
                "required": required,
                "actual": actual,
                "note": note,
            }
        )

    # 1. Điều kiện tiên quyết về tư cách hợp lệ trên muasamcong.mpi.gov.vn
    msc_ok = bool(bidder.get("msc_registered")) and bool(bidder.get("msc_active"))
    add_check(
        "TU_CACH_MSC",
        "Đăng ký và trạng thái hoạt động trên muasamcong.mpi.gov.vn",
        msc_ok,
        "Đã đăng ký và đang hoạt động",
        "Hợp lệ" if msc_ok else "Chưa đăng ký hoặc bị khóa",
    )

    sig_ok = bool(bidder.get("digital_signature_valid"))
    add_check(
        "CHU_KY_SO",
        "Chữ ký số hợp lệ khi nộp E-HSDT",
        sig_ok,
        "Chữ ký số còn hiệu lực",
        "Hợp lệ" if sig_ok else "Không hợp lệ / hết hạn",
    )

    tax_ok = bool(sub.get("tax_obligation_fulfilled"))
    add_check(
        "NGHIA_VU_THUE",
        "Hoàn thành nghĩa vụ kê khai, nộp thuế",
        tax_ok,
        "Đã hoàn thành nghĩa vụ thuế",
        "Đạt" if tax_ok else "Chưa hoàn thành",
    )

    # 2. Hiệu lực E-HSDT
    min_validity = int(req.get("min_bid_validity_days", 90))
    actual_validity = int(sub.get("bid_validity_days", 0))
    add_check(
        "HIEU_LUC_EHSDT",
        "Thời gian có hiệu lực của E-HSDT",
        actual_validity >= min_validity,
        f">= {min_validity} ngày",
        f"{actual_validity} ngày",
    )

    # 3. Bảo đảm dự thầu (Giá trị & Thời hạn >= Hiệu lực E-HSDT + 30 ngày)
    min_sec_amt = float(req.get("min_bid_security_vnd", 0))
    actual_sec_amt = float(sub.get("bid_security_amount_vnd", 0))
    add_check(
        "GIA_TRI_BAO_LANH",
        "Giá trị bảo đảm dự thầu",
        actual_sec_amt >= min_sec_amt,
        f">= {format_vnd(min_sec_amt)}",
        format_vnd(actual_sec_amt),
    )

    extra_days = int(req.get("min_bid_security_extra_days", 30))
    min_sec_days = actual_validity + extra_days
    actual_sec_days = int(sub.get("bid_security_validity_days", 0))
    add_check(
        "HIEU_LUC_BAO_LANH",
        "Thời hạn hiệu lực bảo đảm dự thầu",
        actual_sec_days >= min_sec_days,
        f">= {min_sec_days} ngày (hiệu lực E-HSDT + {extra_days} ngày)",
        f"{actual_sec_days} ngày",
    )

    # 4. Năng lực tài chính: Doanh thu bình quân & Nguồn lực tài chính (vốn lưu động)
    revenues = [float(x) for x in sub.get("annual_revenues_vnd", [])]
    avg_rev = sum(revenues) / len(revenues) if revenues else 0.0
    min_avg_rev = float(req.get("min_avg_annual_revenue_vnd", 0))
    add_check(
        "DOANH_THU_BINH_QUAN",
        "Doanh thu bình quân hằng năm",
        avg_rev >= min_avg_rev,
        f">= {format_vnd(min_avg_rev)}",
        f"{format_vnd(avg_rev)} ({len(revenues)} năm)",
    )

    min_wc = float(req.get("min_working_capital_vnd", 0))
    actual_wc = float(sub.get("working_capital_vnd", 0))
    add_check(
        "NGUON_LUC_TAI_CHINH",
        "Nguồn lực tài chính / Vốn lưu động",
        actual_wc >= min_wc,
        f">= {format_vnd(min_wc)}",
        format_vnd(actual_wc),
    )

    # 5. Hợp đồng tương tự
    min_sim_count = int(req.get("min_similar_contracts_count", 1))
    min_sim_val = float(req.get("min_similar_contract_value_vnd", 0))
    contracts = sub.get("similar_contracts", [])
    qualifying = [
        c
        for c in contracts
        if float(c.get("value_vnd", 0)) >= min_sim_val and float(c.get("completion_percent", 0)) >= 80
    ]
    add_check(
        "HOP_DONG_TUONG_TU",
        "Kinh nghiệm thực hiện hợp đồng tương tự",
        len(qualifying) >= min_sim_count,
        f">= {min_sim_count} HĐ, mỗi HĐ >= {format_vnd(min_sim_val)} (hoàn thành >= 80%)",
        f"{len(qualifying)}/{len(contracts)} HĐ đạt chuẩn",
    )

    # 6. Nhân sự chủ chốt & Thiết bị chủ yếu
    min_staff = int(req.get("min_key_personnel_count", 0))
    actual_staff = int(sub.get("key_personnel_count", 0))
    add_check(
        "NHAN_SU_CHU_CHOT",
        "Nhân sự chủ chốt",
        actual_staff >= min_staff,
        f">= {min_staff} nhân sự",
        f"{actual_staff} nhân sự",
    )

    min_equip = int(req.get("min_key_equipment_count", 0))
    actual_equip = int(sub.get("key_equipment_count", 0))
    add_check(
        "THIET_BI_CHU_YEU",
        "Thiết bị chủ yếu",
        actual_equip >= min_equip,
        f">= {min_equip} thiết bị",
        f"{actual_equip} thiết bị",
    )

    failed = [c for c in checks if not c["passed"]]
    verdict = "GO" if not failed else "NO-GO"

    return {
        "package_code": pkg.get("package_code", ""),
        "package_name": pkg.get("package_name", ""),
        "bidder_name": bidder.get("company_name", ""),
        "tax_code": bidder.get("tax_code", ""),
        "verdict": verdict,
        "passed_count": len(checks) - len(failed),
        "total_checks": len(checks),
        "failed_codes": [c["code"] for c in failed],
        "checks": checks,
    }


def print_text_report(result: dict[str, Any]) -> None:
    """In báo cáo thẩm định E-HSDT tiếng Việt ra terminal."""
    print("=" * 72)
    print("BÁO CÁO THẨM ĐỊNH E-HSDT (LUẬT ĐẤU THẦU 22/2023/QH15 & NĐ 24/2024/NĐ-CP)")
    print("=" * 72)
    print(f"Mã E-TBMT  : {result['package_code']}")
    print(f"Gói thầu   : {result['package_name']}")
    print(f"Nhà thầu   : {result['bidder_name']} (MST: {result['tax_code']})")
    print("-" * 72)
    for idx, item in enumerate(result["checks"], start=1):
        print(f"{idx:02d}. [{item['status']}] {item['name']}")
        print(f"    Yêu cầu: {item['required']} | Thực tế: {item['actual']}")
    print("-" * 72)
    print(
        f"KẾT LUẬN   : {result['verdict']} "
        f"({result['passed_count']}/{result['total_checks']} tiêu chí đạt)"
    )
    if result["failed_codes"]:
        print(f"Tiêu chí không đạt: {', '.join(result['failed_codes'])}")
    print("=" * 72)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Thẩm định điều kiện tiên quyết và năng lực E-HSDT trên muasamcong.mpi.gov.vn."
    )
    parser.add_argument("input_json", type=Path, help="Đường dẫn file JSON hồ sơ gói thầu E-HSDT")
    parser.add_argument("--json", action="store_true", help="Xuất kết quả dưới dạng JSON")
    args = parser.parse_args()

    if not args.input_json.is_file():
        print(f"Lỗi: Không tìm thấy file đầu vào: {args.input_json}", file=sys.stderr)
        return 1

    data = json.loads(args.input_json.read_text(encoding="utf-8"))
    result = evaluate_ehsdt(data)

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print_text_report(result)

    return 0 if result["verdict"] == "GO" else 2


if __name__ == "__main__":
    raise SystemExit(main())
