// 操作の結果を知らせる通知（toast）の表示位置
// 通知を出すきっかけには、ホームのタイムラインでの記録の削除を使う（削除の振る舞いは record/delete-record.spec.ts で検証している）
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';
import { notification } from '../../helpers/notification';
import { createStudyLog } from '../../helpers/studyLog';
import { chooseTimelineItemMenu } from '../../helpers/timeline';

// 要素から画面の上下左右の端までの距離
async function gapsToViewportEdges(page: Page, locator: Locator) {
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  if (!box || !viewport) throw new Error('通知の位置か画面の大きさを取得できませんでした');
  return {
    top: box.y,
    bottom: viewport.height - (box.y + box.height),
    left: box.x,
    right: viewport.width - (box.x + box.width),
  };
}

async function deleteRecordToShowNotification(page: Page, memo: string) {
  await page.goto('/home');
  await chooseTimelineItemMenu(page, memo, '削除');
  await page
    .getByRole('dialog', { name: '記録を削除' })
    .getByRole('button', { name: '削除' })
    .click();
  await expect(notification(page)).toHaveText('記録を削除しました。');
}

// 端からの距離の上限。通知は端から少し離して置かれるので、その余白を含めて端に寄っていることを確かめる
const NEAR_EDGE_PX = 48;

test.describe('通知の表示位置', () => {
  test('PC の画面幅では、画面の右下に表示される', async ({ loggedInPage: page, testUser }) => {
    const memo = `通知の位置を確かめる記録 ${testUser.id}`;
    await createStudyLog(testUser.id, { memo });

    await deleteRecordToShowNotification(page, memo);

    // 表示されるときは画面の外から動いてくるので、止まるまで確かめ直す
    await expect(async () => {
      const gaps = await gapsToViewportEdges(page, notification(page));
      expect(gaps.right).toBeLessThanOrEqual(NEAR_EDGE_PX);
      expect(gaps.bottom).toBeLessThanOrEqual(NEAR_EDGE_PX);
    }).toPass({ timeout: 5_000 });
  });

  test('スマホの画面幅では、ヘッダーに重ならず、そのすぐ下に表示される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const memo = `スマホで通知の位置を確かめる記録 ${testUser.id}`;
    await createStudyLog(testUser.id, { memo });
    await page.setViewportSize({ width: 390, height: 844 });

    await deleteRecordToShowNotification(page, memo);

    await expect(async () => {
      const header = await page.getByRole('banner').boundingBox();
      if (!header) throw new Error('ヘッダーの位置を取得できませんでした');
      const { top } = await gapsToViewportEdges(page, notification(page));
      const gapBelowHeader = top - (header.y + header.height);
      expect(gapBelowHeader).toBeGreaterThanOrEqual(0);
      expect(gapBelowHeader).toBeLessThanOrEqual(NEAR_EDGE_PX);
    }).toPass({ timeout: 5_000 });
  });
});
