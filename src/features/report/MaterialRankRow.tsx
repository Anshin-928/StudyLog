// src/features/report/MaterialRankRow.tsx
// 教材の順位・画像・教材名・学習時間・割合の1件分（教材ランキング / 教材別の割合の詳細 共通）

import { Box, LinearProgress, Typography, alpha } from '@mui/material';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import { type PieItem, formatDuration } from './reportUtils';

export default function MaterialRankRow({
  item,
  rank,
  total,
}: {
  item: PieItem;
  rank: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.75 }}>
        <Typography
          sx={{
            width: 20,
            textAlign: 'center',
            fontWeight: 'bold',
            fontSize: '13px',
            color: rank <= 3 ? item.color : 'text.disabled',
            flexShrink: 0,
          }}
        >
          {rank}
        </Typography>
        {item.image ? (
          <Box
            component="img"
            src={item.image}
            sx={{
              width: 32,
              height: 44,
              flexShrink: 0,
              objectFit: 'cover',
              borderRadius: '4px',
              border: '1px solid',
              borderColor: 'divider',
            }}
          />
        ) : (
          <Box
            sx={{
              width: 32,
              height: 44,
              flexShrink: 0,
              borderRadius: '4px',
              backgroundColor: alpha(item.color, 0.12),
              color: item.color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <MenuBookOutlinedIcon sx={{ fontSize: '18px' }} />
          </Box>
        )}
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography
            sx={{
              fontSize: '13px',
              fontWeight: 'bold',
              color: 'text.primary',
              display: '-webkit-box',
              overflow: 'hidden',
              overflowWrap: 'anywhere',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: 2,
              lineHeight: 1.3,
            }}
          >
            {item.name}
          </Typography>
          <Typography sx={{ fontSize: '12px', color: 'text.secondary', mt: 0.25 }}>
            {formatDuration(item.value)}
          </Typography>
        </Box>
        <Typography
          sx={{
            fontSize: '13px',
            color: item.color,
            fontWeight: 'bold',
            flexShrink: 0,
            minWidth: '36px',
            textAlign: 'right',
          }}
        >
          {pct}%
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={pct}
        sx={{
          height: 6,
          borderRadius: 3,
          ml: '36px',
          backgroundColor: alpha(item.color, 0.12),
          '& .MuiLinearProgress-bar': { backgroundColor: item.color, borderRadius: 3 },
        }}
      />
    </>
  );
}
