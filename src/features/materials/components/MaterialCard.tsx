// src/features/materials/components/MaterialCard.tsx

import React, { useState } from 'react';
import {
  Box,
  Card,
  CardMedia,
  CardContent,
  Typography,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  useTheme,
  alpha,
} from '@mui/material';
import MoreVertOutlinedIcon from '@mui/icons-material/MoreVertOutlined';
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DragIndicatorOutlinedIcon from '@mui/icons-material/DragIndicatorOutlined';

interface MaterialCardProps {
  material: { id: string; name: string; image: string };
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  borderColor?: string;
  borderWidth?: number;
  isReorderMode?: boolean;
  dragHandleProps?: Record<string, unknown>;
}

export default function MaterialCard({
  material,
  onDelete,
  onEdit,
  borderWidth = 1,
  isReorderMode,
  dragHandleProps,
}: MaterialCardProps) {
  const theme = useTheme();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };
  const handleMenuClose = () => setAnchorEl(null);
  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(material.id);
    handleMenuClose();
  };
  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit(material.id);
    handleMenuClose();
  };

  return (
    <>
      <Card
        sx={{
          // 中の表紙・余白・文字は、カードの幅を基準（cqi）にして大きさを変える
          containerType: 'inline-size',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '12px',
          transition: 'transform 0.2s',
          '&:hover': {
            transform: 'translateY(-0.5px)',
            boxShadow:
              theme.palette.mode === 'dark'
                ? '0 6px 20px rgba(0,0,0,0.4)'
                : '0 4px 16px rgba(0,0,0,0.15)',
          },
          position: 'relative',
          border: `${borderWidth}px solid`,
          borderColor: 'divider',
          backgroundColor: 'background.paper',
          ...(isReorderMode && {
            WebkitTouchCallout: 'none',
            WebkitUserSelect: 'none',
            userSelect: 'none',
          }),
        }}
      >
        <Box
          sx={{
            height: 'calc(40px + 72cqi)',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pt: '14px',
            pb: '0',
            px: 'clamp(8px, 8.5cqi, 16px)',
          }}
        >
          <CardMedia
            component="img"
            sx={{
              height: '100%',
              maxHeight: '85%',
              width: 'auto',
              maxWidth: '100%',
              objectFit: 'contain',
            }}
            image={material.image}
            alt={material.name}
          />
        </Box>

        {/* メニューボタン */}
        {isReorderMode ? (
          <Box
            {...(dragHandleProps ?? {})}
            onContextMenu={(e) => e.preventDefault()}
            sx={{
              position: 'absolute',
              top: 'clamp(2px, 6.5cqi - 5px, 8px)',
              right: 'clamp(2px, 6.5cqi - 5px, 8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              cursor: 'grab',
              touchAction: 'none',
              '&:active': { cursor: 'grabbing' },
              WebkitTouchCallout: 'none',
              WebkitUserSelect: 'none',
              userSelect: 'none',
            }}
          >
            <DragIndicatorOutlinedIcon
              sx={{ fontSize: 'clamp(16px, 11.5px + 4.4cqi, 20px)', color: 'text.disabled' }}
            />
          </Box>
        ) : (
          <IconButton
            size="small"
            onClick={handleMenuOpen}
            sx={{
              position: 'absolute',
              top: 'clamp(0px, 8.7cqi - 9px, 8px)',
              right: 'clamp(0px, 8.7cqi - 9px, 8px)',
              color: 'text.secondary',
              p: 'clamp(4px, 4.4cqi - 0.5px, 8px)',
              backgroundColor: alpha(theme.palette.background.paper, 0.7),
              '&:hover': { backgroundColor: 'action.hover' },
            }}
          >
            <MoreVertOutlinedIcon sx={{ fontSize: 'clamp(18px, 15.8px + 2.2cqi, 20px)' }} />
          </IconButton>
        )}

        {/* タイトル部分 */}
        <CardContent
          sx={{
            p: 'clamp(4px, 8.7cqi - 5px, 12px) clamp(6px, 6.5cqi - 0.7px, 12px) !important',
            flexGrow: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-start',
          }}
        >
          <Typography
            sx={{
              color: 'text.primary',
              fontWeight: 'bold',
              lineHeight: 1.2,
              fontSize: 'clamp(10px, 5.5px + 4.4cqi, 14px)',
              display: '-webkit-box',
              overflow: 'hidden',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: 3,
              height: '3.6em', // 3行分（lineHeight 1.2 × 3）
            }}
          >
            {material.name}
          </Typography>
        </CardContent>
      </Card>

      {/* カード専用のメニュー */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        onClick={(e) => e.stopPropagation()}
        sx={{
          '& .MuiPaper-root': {
            borderRadius: '12px',
            minWidth: '120px',
            backgroundImage: 'none',
            boxShadow:
              theme.palette.mode === 'dark'
                ? '0 4px 16px rgba(0,0,0,0.5)'
                : '0 4px 12px rgba(0,0,0,0.1)',
          },
        }}
      >
        <MenuItem onClick={handleEditClick} sx={{ borderRadius: '8px', mx: 1, mb: 0.5 }}>
          <ListItemIcon>
            <EditNoteOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
          </ListItemIcon>
          編集
        </MenuItem>
        <MenuItem onClick={handleDeleteClick} sx={{ borderRadius: '8px', mx: 1 }}>
          <ListItemIcon>
            <DeleteOutlineIcon fontSize="small" color="error" />
          </ListItemIcon>
          <Typography color="error">削除</Typography>
        </MenuItem>
      </Menu>
    </>
  );
}
