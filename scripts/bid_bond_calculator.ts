#!/usr/bin/env node
/**
 * Tính toán bảo đảm dự thầu (1%-3%), bảo đảm thực hiện hợp đồng (2%-10%),
 * điều chỉnh thư giảm giá và cảnh báo sai lệch đơn giá theo Luật Đấu thầu 22/2023/QH15.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

interface UnitPriceItem {
  item_code: string;
  name: string;
  estimated_unit_price_vnd: number;
  bid_unit_price_vnd: number;
  quantity: number;
}

interface CliOptions {
  packagePrice: number;
  bidPrice: number;
  validityDays: number;
  discountPercent: number;
  bidBondRate: number;
  perfBondRate: number;
  itemsFile: string;
  asJson: boolean;
}

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const SCRIPT_DIR = path.dirname(SCRIPT_PATH);

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("en-US").replace(/,/g, ".")} VNĐ`;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    packagePrice: 0,
    bidPrice: 0,
    validityDays: 90,
    discountPercent: 0,
    bidBondRate: 1.5,
    perfBondRate: 5.0,
    itemsFile: "",
    asJson: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === "--package-price" && next) {
      opts.packagePrice = Number(next);
      i += 1;
    } else if (arg === "--bid-price" && next) {
      opts.bidPrice = Number(next);
      i += 1;
    } else if (arg === "--validity-days" && next) {
      opts.validityDays = Number(next);
      i += 1;
    } else if (arg === "--discount-percent" && next) {
      opts.discountPercent = Number(next);
      i += 1;
    } else if (arg === "--bond-rate" && next) {
      opts.bidBondRate = Number(next);
      i += 1;
    } else if (arg === "--perf-rate" && next) {
      opts.perfBondRate = Number(next);
      i += 1;
    } else if (arg === "--items-file" && next) {
      opts.itemsFile = next;
      i += 1;
    } else if (arg === "--json") {
      opts.asJson = true;
    }
  }
  return opts;
}

function evaluateUnitItems(items: UnitPriceItem[]): Array<Record<string, unknown>> {
  const flags: Array<Record<string, unknown>> = [];
  for (const item of items) {
    if (item.estimated_unit_price_vnd <= 0) continue;
    const diffRatio =
      ((item.bid_unit_price_vnd - item.estimated_unit_price_vnd) /
        item.estimated_unit_price_vnd) *
      100;
    if (Math.abs(diffRatio) >= 20) {
      flags.push({
        item_code: item.item_code,
        name: item.name,
        deviation_percent: Number(diffRatio.toFixed(2)),
        flag: "CANH_BAO_DON_GIA",
      });
    }
  }
  return flags;
}

function main(): void {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.packagePrice <= 0 || opts.bidPrice <= 0 || opts.validityDays <= 0) {
    console.error(
      "Cách dùng: node scripts/bid_bond_calculator.ts --package-price <VND> --bid-price <VND> --validity-days <NGAY> [--discount-percent <%>] [--bond-rate <1-3>] [--perf-rate <2-10>] [--items-file <json>] [--json]"
    );
    process.exit(1);
  }

  const bidBondMin = opts.packagePrice * 0.01;
  const bidBondMax = opts.packagePrice * 0.03;
  const recommendedBidBond = opts.packagePrice * (opts.bidBondRate / 100);
  const minBondValidityDays = opts.validityDays + 30;

  const discountAmount = opts.bidPrice * (opts.discountPercent / 100);
  const effectiveBidPrice = opts.bidPrice - discountAmount;

  const perfBondMin = effectiveBidPrice * 0.02;
  const perfBondMax = effectiveBidPrice * 0.1;
  const recommendedPerfBond = effectiveBidPrice * (opts.perfBondRate / 100);

  const packageRatioPercent = (effectiveBidPrice / opts.packagePrice) * 100;
  const lowBidWarning = packageRatioPercent < 80;

  let itemFlags: Array<Record<string, unknown>> = [];
  if (opts.itemsFile) {
    const resolved = path.isAbsolute(opts.itemsFile)
      ? opts.itemsFile
      : path.resolve(process.cwd(), opts.itemsFile);
    if (fs.existsSync(resolved)) {
      const parsed = JSON.parse(fs.readFileSync(resolved, "utf-8"));
      const items: UnitPriceItem[] =
        parsed?.submission?.unit_price_items ?? (Array.isArray(parsed) ? parsed : []);
      itemFlags = evaluateUnitItems(items);
    }
  }

  const summary = {
    script_dir: SCRIPT_DIR,
    package_price_vnd: opts.packagePrice,
    bid_price_vnd: opts.bidPrice,
    discount_percent: opts.discountPercent,
    discount_amount_vnd: discountAmount,
    effective_bid_price_vnd: effectiveBidPrice,
    bid_to_package_ratio_percent: Number(packageRatioPercent.toFixed(2)),
    bid_security: {
      min_1_percent_vnd: bidBondMin,
      max_3_percent_vnd: bidBondMax,
      selected_rate_percent: opts.bidBondRate,
      recommended_amount_vnd: recommendedBidBond,
      min_validity_days: minBondValidityDays,
    },
    performance_bond: {
      min_2_percent_vnd: perfBondMin,
      max_10_percent_vnd: perfBondMax,
      selected_rate_percent: opts.perfBondRate,
      recommended_amount_vnd: recommendedPerfBond,
      low_bid_abnormally_warning: lowBidWarning,
      max_extra_security_if_low_bid_percent: lowBidWarning ? 30 : 10,
    },
    unit_price_deviation_flags: itemFlags,
  };

  if (opts.asJson) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  console.log("========================================================================");
  console.log("BẢNG TÍNH BẢO LÃNH ĐẤU THẦU & PHÂN TÍCH GIÁ DỰ THẦU");
  console.log("========================================================================");
  console.log(`Giá gói thầu được duyệt   : ${formatVnd(opts.packagePrice)}`);
  console.log(`Giá dự thầu gốc           : ${formatVnd(opts.bidPrice)}`);
  console.log(`Thư giảm giá (%)          : ${opts.discountPercent}% (-${formatVnd(discountAmount)})`);
  console.log(`Giá dự thầu sau giảm giá  : ${formatVnd(effectiveBidPrice)} (${summary.bid_to_package_ratio_percent}% giá gói thầu)`);
  console.log("------------------------------------------------------------------------");
  console.log(`Bảo đảm dự thầu (1% - 3%) : ${formatVnd(bidBondMin)} .. ${formatVnd(bidBondMax)}`);
  console.log(`Mức đề xuất (${opts.bidBondRate}%)       : ${formatVnd(recommendedBidBond)}`);
  console.log(`Hiệu lực bảo lãnh tối thiểu: ${minBondValidityDays} ngày (Hiệu lực E-HSDT ${opts.validityDays} + 30 ngày)`);
  console.log("------------------------------------------------------------------------");
  console.log(`Bảo đảm thực hiện HĐ (2%-10%): ${formatVnd(perfBondMin)} .. ${formatVnd(perfBondMax)}`);
  console.log(`Mức đề xuất (${opts.perfBondRate}%)       : ${formatVnd(recommendedPerfBond)}`);
  if (lowBidWarning) {
    console.log("CẢNH BÁO: Giá sau giảm giá < 80% giá gói thầu! Chủ đầu tư có thể yêu cầu làm rõ hoặc nâng bảo đảm thực hiện HĐ lên tối đa 30%.");
  }
  if (itemFlags.length > 0) {
    console.log(`Cảnh báo đơn giá lệch >= 20%: ${itemFlags.length} hạng mục`);
  } else {
    console.log("Cảnh báo đơn giá lệch >= 20%: Không phát hiện sai lệch bất thường.");
  }
  console.log("========================================================================");
}

main();
