// src/app/Sidebar.tsx

import {
  Drawer,
  Toolbar,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useMediaQuery,
  useTheme,
  alpha,
} from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';
import React from 'react';

import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import ModeEditOutlineOutlinedIcon from '@mui/icons-material/ModeEditOutlineOutlined';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';

interface SidebarItem {
  text: string;
  path: string;
  icon: React.ReactElement;
}

const mainMenus: SidebarItem[] = [
  { text: 'ホーム', path: '/home', icon: <HomeOutlinedIcon /> },
  { text: '記録する', path: '/record', icon: <ModeEditOutlineOutlinedIcon /> },
  { text: 'レポート', path: '/report', icon: <BarChartOutlinedIcon /> },
  { text: '教材管理', path: '/materials', icon: <MenuBookOutlinedIcon /> },
  { text: '設定', path: '/settings', icon: <SettingsOutlinedIcon /> },
];

const closedDrawerWidth = 72;
// 画面幅に応じて変える。下限の 168px は、一番長いメニューの文字が折り返さずに収まる幅
const openDrawerWidth = 'clamp(168px, 70px + 16.4vw, 250px)';
// サイドバーの幅と、中のメニューの余白・角丸を同じ時間で変える（ずれるとメニューの背景が逆方向に飛んで見える）
const toggleDuration = '0.2s';

interface SidebarProps {
  isSidebarOpen: boolean;
}

export default function Sidebar({ isSidebarOpen }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  if (isMobile) return null;

  const selectedBg =
    theme.palette.mode === 'dark' ? alpha(theme.palette.primary.main, 0.18) : '#D3E3FD';

  return (
    <Drawer
      variant="permanent"
      anchor="left"
      open={isSidebarOpen}
      sx={{
        width: isSidebarOpen ? openDrawerWidth : closedDrawerWidth,
        flexShrink: 0,
        whiteSpace: 'nowrap',
        boxSizing: 'border-box',
        transition: `width ${toggleDuration}`,
        '& .MuiDrawer-paper': {
          width: isSidebarOpen ? openDrawerWidth : closedDrawerWidth,
          transition: `width ${toggleDuration}`,
          overflowX: 'hidden',
          backgroundColor: theme.palette.background.default,
          borderRight: 'none',
          color: theme.palette.text.primary,
        },
      }}
    >
      <Toolbar />
      <List sx={{ px: 0 }}>
        {mainMenus.map((item) => {
          const isSelected = location.pathname === item.path;
          return (
            <ListItem key={item.text} disablePadding sx={{ display: 'block', mb: 0 }}>
              <ListItemButton
                onClick={() => navigate(item.path)}
                selected={isSelected}
                sx={{
                  minHeight: 48,
                  justifyContent: 'flex-start',
                  ml: isSidebarOpen ? 0 : 1,
                  mr: isSidebarOpen ? 2 : 1,
                  px: 0,
                  borderRadius: isSidebarOpen ? '0 24px 24px 0' : '24px',
                  transition: `margin ${toggleDuration}, border-radius ${toggleDuration}, background-color 0.15s`,
                  '&.Mui-selected': {
                    backgroundColor: selectedBg,
                    '&:hover': { backgroundColor: selectedBg },
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 0,
                    ml: isSidebarOpen ? '24px' : '16px',
                    mr: '16px',
                    transition: `margin ${toggleDuration}`,
                    justifyContent: 'center',
                    color: isSelected ? theme.palette.primary.main : 'inherit',
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                {isSidebarOpen && (
                  <ListItemText
                    primary={item.text}
                    sx={{ '& .MuiTypography-root': { fontWeight: isSelected ? 'bold' : 'medium' } }}
                  />
                )}
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Drawer>
  );
}
