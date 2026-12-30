// 日本時間（playwright.config.ts の timezoneId）での日付の計算。テストを実行するマシンのタイムゾーンに依存しない
const DAY_MS = 24 * 60 * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

// 日本時間で n 日前の正午。日付の境目から離して、実行する時刻で日付がずれないようにする
export function jstNoonDaysAgo(n: number): Date {
  const jstToday = Math.floor((Date.now() + JST_OFFSET_MS) / DAY_MS) * DAY_MS;
  return new Date(jstToday - n * DAY_MS + 12 * 60 * 60 * 1000 - JST_OFFSET_MS);
}

// 日付の入力欄に入れる形式（YYYY-MM-DD）
export function jstDateInput(date: Date): string {
  return new Date(date.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

// グラフの日付の表示（「M/D」と曜日が続く）
export function jstDayLabel(date: Date): string {
  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  return `${jst.getUTCMonth() + 1}/${jst.getUTCDate()}${'日月火水木金土'[jst.getUTCDay()]}`;
}
