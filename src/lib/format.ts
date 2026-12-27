import type { StatusStok } from '@/types/barang';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID');

export function formatRupiah(amount: number): string {
  const safeValue = Number.isFinite(amount) ? amount : 0;
  return rupiahFormatter.format(safeValue);
}

export function formatNumber(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return numberFormatter.format(safeValue);
}

export interface StatusStokInfo {
  key: StatusStok;
  label: string;
  badgeClass: string;
  dotClass: string;
}

export function getStatusStok(stok: number): StatusStokInfo {
  if (stok <= 0) {
    return {
      key: 'habis',
      label: 'Habis',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500',
    };
  }

  if (stok <= 5) {
    return {
      key: 'menipis',
      label: 'Menipis',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      dotClass: 'bg-amber-500',
    };
  }

  return {
    key: 'tersedia',
    label: 'Tersedia',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  };
}

export function getCurrentWibTimestamp(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '00';

  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')}:${get('second')}`;
}

export function formatUpdatedAt(value?: string): string {
  if (!value || !value.trim()) return '-';

  const match = value
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!match) return value;

  const [, year, month, day, hour, minute] = match;
  const bulan = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  const monthIndex = Number(month) - 1;
  const monthLabel = bulan[monthIndex] ?? month;

  return `${Number(day)} ${monthLabel} ${year}, ${hour}:${minute} WIB`;
}
