// src/components/FullWidthTabs.tsx

import { Children } from 'react';
import { Tabs } from '@mui/material';
import type { SxProps, TabsProps, Theme } from '@mui/material';

interface FullWidthTabsProps {
  value: number;
  onChange: (event: React.SyntheticEvent, value: number) => void;
  children: TabsProps['children'];
  sx?: SxProps<Theme>;
  indicatorSx?: SxProps<Theme>;
}

// 等幅のタブを横幅いっぱいに並べる。value は選択中のタブの番号（左から 0 始まり）
export default function FullWidthTabs({
  value,
  onChange,
  children,
  sx,
  indicatorSx,
}: FullWidthTabsProps) {
  // MUI は下線の位置と幅を px で計算し、タブの幅が変わったあとに少し待ってから計算し直すため、下線が遅れて動く。
  // タブは等幅なので、割合で指定して、タブの幅が変わるのと同時に下線も変わるようにする
  const tabWidthPercent = 100 / Children.count(children);
  const indicatorStyle = {
    left: `${value * tabWidthPercent}%`,
    width: `${tabWidthPercent}%`,
  };

  // data-testid は e2e で下線の位置を測るため（下線には role も文字もない）
  const indicatorProps = {
    sx: indicatorSx,
    style: indicatorStyle,
    'data-testid': 'tab-indicator',
  };

  return (
    <Tabs
      value={value}
      onChange={onChange}
      variant="fullWidth"
      sx={sx}
      slotProps={{ indicator: indicatorProps }}
    >
      {children}
    </Tabs>
  );
}
