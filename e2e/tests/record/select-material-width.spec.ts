// 「教材を選択」ダイアログで、教材カードが幅に応じてなめらかに大きさを変えて並ぶこと
import type { Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';
import { createMaterial } from '../../helpers/studyLog';

// 小数の丸めの分だけ許す
const MAX_GAP_PX = 1;
// どの画面幅でも2行以上になる件数
const MATERIAL_COUNT = 14;

async function openDialog(page: Page, userId: string) {
  await Promise.all(
    Array.from({ length: MATERIAL_COUNT }, (_, i) => createMaterial(userId, `選択用教材${i}`)),
  );
  await page.goto('/record');
  await page.getByText('教材を選択').first().click();
  await expect(page.getByRole('dialog').getByText(/^選択用教材\d+$/)).toHaveCount(MATERIAL_COUNT);
}

// カードの枠には role も名前もないため、題名の位置から、1行目の列数と、行の間隔（カードの高さ＋すき間）を測る
async function measureCards(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  // カードの大きさは少しずつ変わることがあるので、題名の位置が動かなくなってから測る
  const tops = await page
    .getByRole('dialog')
    .getByText(/^選択用教材\d+$/)
    .evaluateAll(
      (elements) =>
        new Promise<number[]>((resolve) => {
          const STABLE_FRAMES = 10;
          let previous = '';
          let stableFrames = 0;
          const measure = () => {
            const current = elements.map((element) => element.getBoundingClientRect().top);
            stableFrames = current.join() === previous ? stableFrames + 1 : 0;
            previous = current.join();
            if (stableFrames >= STABLE_FRAMES) resolve(current);
            else requestAnimationFrame(measure);
          };
          requestAnimationFrame(measure);
        }),
    );
  const firstTop = Math.min(...tops);
  const isFirstRow = (top: number) => top - firstTop <= MAX_GAP_PX;
  return {
    columns: tops.filter(isFirstRow).length,
    rowPitch: Math.min(...tops.filter((top) => !isFirstRow(top))) - firstTop,
  };
}

test.describe('「教材を選択」ダイアログの表示', () => {
  test('スマホの幅では、教材カードが3列に並ぶ', async ({ loggedInPage: page, testUser }) => {
    await openDialog(page, testUser.id);

    for (const width of [320, 375, 430]) {
      await expect(async () => {
        const { columns } = await measureCards(page, width);
        expect(columns, `画面幅 ${width}px の列数`).toBe(3);
      }).toPass({ timeout: 5000 });
    }
  });

  test('画面幅が 600px をまたいでも、教材カードの大きさが急に変わらない', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await openDialog(page, testUser.id);

    await expect(async () => {
      const below = await measureCards(page, 599);
      const above = await measureCards(page, 600);
      expect(above.columns, '列数').toBe(below.columns);
      // ダイアログの余白の違いの分だけは変わる
      expect(Math.abs(above.rowPitch - below.rowPitch), '行の間隔の差').toBeLessThanOrEqual(10);
    }).toPass({ timeout: 5000 });
  });
});
