// src/features/report/trendChartSizes.ts

// 学習時間の推移のグラフ（最初の画面・詳細画面）の大きさ。
// グラフの幅を基準（cqi）にして変えるので、表の親要素に containerType: 'inline-size' を付けて使う
export const trendChartSizes = {
  iconColumn: 'clamp(46px, 24px + 7.2cqi, 60px)',
  rightPad: 'clamp(6px, 5.2cqi - 10px, 16px)',
  tickRight: 'clamp(4px, 2cqi - 2px, 8px)',
  smallFont: 'clamp(9px, 7.5px + 0.5cqi, 10px)',
  dateFont: 'clamp(10px, 7px + 1cqi, 12px)',
  dowFont: 'clamp(9px, 6px + 1cqi, 11px)',
} as const;
