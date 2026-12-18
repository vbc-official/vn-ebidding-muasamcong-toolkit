#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
INPUT_JSON="${1:-${ROOT_DIR}/templates/sample-ehsdt-package.json}"

PYTHON_BIN="${PYTHON_BIN:-python3}"
if ! command -v "${PYTHON_BIN}" >/dev/null 2>&1; then
  PYTHON_BIN="python"
fi

echo "[1/3] Thẩm định E-HSDT (GO / NO-GO)..."
"${PYTHON_BIN}" "${SCRIPT_DIR}/ebidding_evaluator.py" "${INPUT_JSON}"

echo "[2/3] Tính toán bảo lãnh dự thầu & bảo đảm thực hiện hợp đồng..."
node "${SCRIPT_DIR}/bid_bond_calculator.ts" \
  --package-price 5000000000 \
  --bid-price 4750000000 \
  --validity-days 90 \
  --items-file "${INPUT_JSON}"

echo "[3/3] Kiểm tra danh mục đóng thầu & thể thức NĐ 30/2020..."
node "${SCRIPT_DIR}/ehsdt_checklist_exporter.js" "${INPUT_JSON}"
