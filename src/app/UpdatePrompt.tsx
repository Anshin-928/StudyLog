// src/app/UpdatePrompt.tsx
// 新しいバージョンが公開されたら再読み込みを促す。
// SPA/PWAは開いたままだと古いコードで動き続け、DB側の変更（廃止したAPI・RLSの強化など）と食い違うため、
// 定期的に更新を確認する。新しいService Workerは autoUpdate で自動的に有効になる（vite.config.ts）が、
// 画面のコードは再読み込みするまで古いままなので、入力中の内容を勝手に失わせないよう、再読み込みはユーザーの操作で行う

import { useEffect } from 'react';
import { toast } from 'sonner';

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

// 再読み込みするまで出し続ける。id を固定して、何度切り替わっても1件だけにする
function showUpdateNotification() {
  toast.info('新しいバージョンがあります。', {
    id: 'app-update',
    duration: Infinity,
    dismissible: false,
    action: { label: '更新', onClick: () => window.location.reload() },
  });
}

export default function UpdatePrompt() {
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    // 初回訪問でService Workerが制御を始めたときは、画面のコードは最新なので知らせない
    const hadController = Boolean(sw.controller);
    const onControllerChange = () => {
      if (hadController) showUpdateNotification();
    };
    sw.addEventListener('controllerchange', onControllerChange);

    const check = () => {
      sw.getRegistration()
        .then((registration) => registration?.update())
        .catch(() => {
          /* オフライン時などは次回に再確認する */
        });
    };
    // バックグラウンドから戻ったときにも確認する（ホーム画面のPWAは開きっぱなしになりやすい）
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    const timer = setInterval(check, UPDATE_CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      sw.removeEventListener('controllerchange', onControllerChange);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return null;
}
