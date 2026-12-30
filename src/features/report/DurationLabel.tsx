// src/features/report/DurationLabel.tsx

import { Box } from '@mui/material';
import { formatDuration } from './reportUtils';

// グラフの1日分の学習時間。幅に入らないときだけ「10時間」と「30分」の間で折り返す
export default function DurationLabel({ minutes }: { minutes: number }) {
  const [, hours, rest] = formatDuration(minutes).match(/^(\d+時間)?(.*)$/) ?? [];
  return (
    <Box component="span" sx={{ whiteSpace: 'normal', wordBreak: 'keep-all' }}>
      {hours}
      <wbr />
      {rest}
    </Box>
  );
}
