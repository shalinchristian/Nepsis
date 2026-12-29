/** Short, readable source label for a prayer card. */
export function shortPrayerSource(source: string): string {
  if (/Hapgood/i.test(source)) return 'Hapgood, Service Book (1906)';
  if (/Apostolic Constitutions/i.test(source)) return 'Apostolic Constitutions (ANF vol. 7)';
  if (/Brenton/i.test(source)) return "Brenton's Septuagint (1851)";
  return source.split(',')[0];
}
