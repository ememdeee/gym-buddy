const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MON = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function longDate(d: Date): string {
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export function shortDate(d: Date): string {
  return `${d.getDate()} ${MON[d.getMonth()]}`;
}
export function monthTitle(d: Date): string {
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function dayName(d: Date): string {
  return DAYS[d.getDay()];
}
export function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 11) return "Pagi";
  if (h < 15) return "Siang";
  if (h < 18) return "Sore";
  return "Malam";
}
export function daysAgo(iso: string | null | undefined, now: Date): string {
  if (!iso) return "belum pernah";
  const a = new Date(iso);
  a.setHours(12, 0, 0, 0);
  const b = new Date(now);
  b.setHours(12, 0, 0, 0);
  const n = Math.round((b.getTime() - a.getTime()) / 86_400_000);
  if (n <= 0) return "hari ini";
  if (n === 1) return "kemarin";
  return `${n} hari lalu`;
}
export function minutes(sec: number): string {
  return `${Math.max(1, Math.round(sec / 60))} mnt`;
}
