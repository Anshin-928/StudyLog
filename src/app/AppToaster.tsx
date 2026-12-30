// src/app/AppToaster.tsx
// 操作の結果の通知（toast）を表示する場所。各画面からは sonner の toast() で出す。
// PC では作業の邪魔になりにくい右下に出す。スマホでは画面下部にナビゲーションがあるので、上部のヘッダーのすぐ下に出す。
// スマホかどうかは、下部のナビゲーションを出すかどうか（AppShell）と同じ基準で決める

import type { CSSProperties } from 'react';
import { GlobalStyles, useMediaQuery, useTheme } from '@mui/material';
import { Toaster } from 'sonner';

// スマホのヘッダー（AppShell の AppBar）の高さ 52px に、余白 12px を足した位置。
// 「更新」を押すまで消えない通知（UpdatePrompt）もあるので、ヘッダーに重ねると操作できなくなる
const MOBILE_TOP_PX = 52 + 12;

export default function AppToaster({ mode }: { mode: 'light' | 'dark' }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  // richColors は背景にも種類ごとの色を付けるので、背景だけカードなどと同じ色（ライトは白、ダークは灰色）に揃える。
  // アイコン・文字の色は richColors のまま残し、枠線は薄くて目立たないので文字と同じ色にする
  const background = theme.palette.background.paper;
  const colorStyle = {
    '--normal-bg': background,
    '--success-bg': background,
    '--info-bg': background,
    '--warning-bg': background,
    '--error-bg': background,
    '--success-border': 'var(--success-text)',
    '--info-border': 'var(--info-text)',
    '--warning-border': 'var(--warning-text)',
    '--error-border': 'var(--error-text)',
  } as CSSProperties;

  return (
    <>
      {/* sonner は文字の太さを変える設定を持たないので、sonner の CSS より優先されるセレクタで上書きする */}
      <GlobalStyles
        styles={{
          '[data-sonner-toaster] [data-sonner-toast][data-styled=true] :is([data-title], [data-button])':
            { fontWeight: 700 },
        }}
      />
      <Toaster
        position={isMobile ? 'top-center' : 'bottom-right'}
        // ホーム画面に追加した PWA では画面の上端がステータスバーやノッチの下まで広がる（index.html の viewport-fit=cover）
        mobileOffset={{ top: `max(${MOBILE_TOP_PX}px, calc(16px + env(safe-area-inset-top)))` }}
        theme={mode}
        richColors
        style={colorStyle}
        customAriaLabel="通知"
      />
    </>
  );
}
