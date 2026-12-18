#!/usr/bin/env node
"use strict";

/**
 * Tạo danh mục kiểm tra đóng thầu E-HSDT và xuất biên bản rà soát theo thể thức NĐ 30/2020/NĐ-CP.
 */

const fs = require("node:fs");
const path = require("node:path");

function formatVnd(amount) {
  return `${Math.round(Number(amount || 0)).toLocaleString("en-US").replace(/,/g, ".")} VNĐ`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildChecklistRows(data) {
  const bidder = data.bidder || {};
  const req = data.requirements || {};
  const sub = data.submission || {};

  const minValidity = Number(req.min_bid_validity_days || 90);
  const actualValidity = Number(sub.bid_validity_days || 0);
  const minSecAmt = Number(req.min_bid_security_vnd || 0);
  const actualSecAmt = Number(sub.bid_security_amount_vnd || 0);
  const extraDays = Number(req.min_bid_security_extra_days || 30);
  const minSecDays = actualValidity + extraDays;
  const actualSecDays = Number(sub.bid_security_validity_days || 0);

  const revenues = Array.isArray(sub.annual_revenues_vnd) ? sub.annual_revenues_vnd.map(Number) : [];
  const avgRev = revenues.length ? revenues.reduce((a, b) => a + b, 0) / revenues.length : 0;
  const minAvgRev = Number(req.min_avg_annual_revenue_vnd || 0);

  const minWc = Number(req.min_working_capital_vnd || 0);
  const actualWc = Number(sub.working_capital_vnd || 0);

  const minSimCount = Number(req.min_similar_contracts_count || 1);
  const minSimVal = Number(req.min_similar_contract_value_vnd || 0);
  const contracts = Array.isArray(sub.similar_contracts) ? sub.similar_contracts : [];
  const qualifyingCount = contracts.filter(
    (c) => Number(c.value_vnd || 0) >= minSimVal && Number(c.completion_percent || 0) >= 80
  ).length;

  const rows = [
    {
      name: "Tư cách hợp lệ & Trạng thái muasamcong.mpi.gov.vn",
      required: "Đang hoạt động, không bị khóa",
      actual: bidder.msc_registered && bidder.msc_active ? "Hợp lệ" : "Không hợp lệ",
      passed: Boolean(bidder.msc_registered && bidder.msc_active),
    },
    {
      name: "Chữ ký số & Nghĩa vụ thuế",
      required: "Chữ ký số hợp lệ, hoàn thành thuế",
      actual: bidder.digital_signature_valid && sub.tax_obligation_fulfilled ? "Đáp ứng" : "Chưa đáp ứng",
      passed: Boolean(bidder.digital_signature_valid && sub.tax_obligation_fulfilled),
    },
    {
      name: "Hiệu lực E-HSDT",
      required: `>= ${minValidity} ngày`,
      actual: `${actualValidity} ngày`,
      passed: actualValidity >= minValidity,
    },
    {
      name: "Bảo đảm dự thầu (Giá trị & Thời hạn)",
      required: `>= ${formatVnd(minSecAmt)} và >= ${minSecDays} ngày`,
      actual: `${formatVnd(actualSecAmt)} (${actualSecDays} ngày)`,
      passed: actualSecAmt >= minSecAmt && actualSecDays >= minSecDays,
    },
    {
      name: "Doanh thu bình quân & Vốn lưu động",
      required: `DT >= ${formatVnd(minAvgRev)}; VLĐ >= ${formatVnd(minWc)}`,
      actual: `DT ${formatVnd(avgRev)}; VLĐ ${formatVnd(actualWc)}`,
      passed: avgRev >= minAvgRev && actualWc >= minWc,
    },
    {
      name: "Hợp đồng tương tự",
      required: `>= ${minSimCount} HĐ (>= ${formatVnd(minSimVal)})`,
      actual: `${qualifyingCount}/${contracts.length} HĐ đạt`,
      passed: qualifyingCount >= minSimCount,
    },
  ];

  return rows;
}

function main() {
  const args = process.argv.slice(2);
  let inputFile = "";
  let outputHtml = "";
  let asJson = false;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--output-html" && args[i + 1]) {
      outputHtml = args[i + 1];
      i += 1;
    } else if (args[i] === "--json") {
      asJson = true;
    } else if (!args[i].startsWith("--") && !inputFile) {
      inputFile = args[i];
    }
  }

  if (!inputFile) {
    console.error("Cách dùng: node scripts/ehsdt_checklist_exporter.js <file-ehsdt.json> [--output-html <out.html>] [--json]");
    process.exit(1);
  }

  const resolvedInput = path.resolve(process.cwd(), inputFile);
  if (!fs.existsSync(resolvedInput)) {
    console.error(`Lỗi: Không tìm thấy file: ${resolvedInput}`);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(resolvedInput, "utf-8"));
  const rows = buildChecklistRows(data);
  const allPassed = rows.every((r) => r.passed);
  const verdict = allPassed ? "ĐỦ ĐIỀU KIỆN NỘP THẦU (GO)" : "CẦN BỔ SUNG / HOÀN THIỆN (NO-GO)";

  if (outputHtml) {
    const templatePath = path.resolve(__dirname, "..", "templates", "bien-ban-ra-soat-thau-nd30.html");
    let html = fs.readFileSync(templatePath, "utf-8");
    const htmlRows = rows
      .map(
        (r, idx) =>
          `<tr><td>${idx + 1}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.required)}</td><td>${escapeHtml(r.actual)}</td><td class="${r.passed ? "status-pass" : "status-fail"}">${r.passed ? "Đạt" : "Không đạt"}</td></tr>`
      )
      .join("\n      ");

    const pkg = data.package_info || {};
    const bidder = data.bidder || {};
    const nd30 = data.nd30_document_control || {};

    html = html
      .replace(/\{\{COMPANY_NAME\}\}/g, escapeHtml(bidder.company_name || ""))
      .replace(/\{\{DOCUMENT_NUMBER\}\}/g, escapeHtml(nd30.document_number || "01/BB-RS-E-HSDT"))
      .replace(/\{\{PACKAGE_CODE\}\}/g, escapeHtml(pkg.package_code || ""))
      .replace(/\{\{PACKAGE_NAME\}\}/g, escapeHtml(pkg.package_name || ""))
      .replace(/\{\{PROCURING_ENTITY\}\}/g, escapeHtml(pkg.procuring_entity || ""))
      .replace(/\{\{TAX_CODE\}\}/g, escapeHtml(bidder.tax_code || ""))
      .replace(/\{\{CLOSING_DATETIME\}\}/g, escapeHtml(pkg.closing_datetime || ""))
      .replace(/\{\{CHECKLIST_ROWS\}\}/g, htmlRows)
      .replace(/\{\{VERDICT_CLASS\}\}/g, allPassed ? "status-pass" : "status-fail")
      .replace(/\{\{FINAL_VERDICT\}\}/g, escapeHtml(verdict))
      .replace(/\{\{ARCHIVED_FORMAT\}\}/g, escapeHtml(nd30.archived_format || "PDF/A"))
      .replace(/\{\{SIGNED_BY\}\}/g, escapeHtml(nd30.signed_by || "Đại diện hợp pháp"));

    const resolvedOut = path.resolve(process.cwd(), outputHtml);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, html, "utf-8");
  }

  if (asJson) {
    console.log(JSON.stringify({ verdict, all_passed: allPassed, items: rows }, null, 2));
    return;
  }

  console.log("========================================================================");
  console.log("DANH MỤC RÀ SOÁT ĐÓNG THẦU E-HSDT & THỂ THỨC NĐ 30/2020/NĐ-CP");
  console.log("========================================================================");
  console.log(`Gói thầu : ${(data.package_info || {}).package_code || ""} - ${(data.package_info || {}).package_name || ""}`);
  console.log(`Nhà thầu : ${(data.bidder || {}).company_name || ""} (MST: ${(data.bidder || {}).tax_code || ""})`);
  console.log("------------------------------------------------------------------------");
  rows.forEach((r, idx) => {
    console.log(`${String(idx + 1).padStart(2, "0")}. [${r.passed ? "ĐẠT" : "CHƯA ĐẠT"}] ${r.name}`);
    console.log(`    Yêu cầu: ${r.required} | Thực tế: ${r.actual}`);
  });
  console.log("------------------------------------------------------------------------");
  console.log(`KẾT LUẬN NĐ 30/2020: ${verdict}`);
  if (outputHtml) {
    console.log(`Đã xuất biên bản HTML: ${outputHtml}`);
  }
  console.log("========================================================================");
}

main();
