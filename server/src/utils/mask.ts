export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  if (phone.length < 7) return phone;
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

export function maskIdCard(idCardNo: string): string {
  if (idCardNo.length < 10) return idCardNo;
  return `${idCardNo.slice(0, 6)}********${idCardNo.slice(-4)}`;
}

/** 订单池仅展示到路段/楼栋级别，隐藏门牌号 */
export function maskAddress(address: string | null | undefined): string {
  if (!address) return '';
  const trimmed = address.trim();
  const simplified = trimmed
    .replace(/[\s,，]*(?:\d+[号栋幢单元室楼层]?[^\s]*)$/, '')
    .replace(/\s+/g, '');
  const base = simplified.length >= 6 ? simplified : trimmed.replace(/\s+/g, '');
  const clipped = base.length > 12 ? base.slice(0, 12) : base;
  return `${clipped}附近`;
}
