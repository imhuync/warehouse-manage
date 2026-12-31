export function calculateDifference(systemQty: number, countedQty: number) {
  if (!Number.isFinite(systemQty) || !Number.isFinite(countedQty) || systemQty < 0 || countedQty < 0) throw new Error("Số lượng không hợp lệ");
  return countedQty - systemQty;
}

export function canFulfill(available: number, requested: number) {
  return Number.isFinite(available) && Number.isFinite(requested) && available >= 0 && requested > 0 && available >= requested;
}

