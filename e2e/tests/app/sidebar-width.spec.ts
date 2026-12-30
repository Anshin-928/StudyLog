// 開いているサイドバーの幅が、画面幅に応じて変わること
import type { Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';

const MENU_NAMES = ['ホーム', '記録する', 'レポート', '教材管理', '設定'];

// 画面幅を変え、幅が変わる動きが止まってからメニューの幅を返す
async function menuWidthAt(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  return page.getByRole('button', { name: '教材管理' }).evaluate(
    (element) =>
      new Promise<number>((resolve) => {
        const STABLE_FRAMES = 10;
        let previousWidth = -1;
        let stableFrames = 0;
        const measure = () => {
          const { width } = element.getBoundingClientRect();
          stableFrames = width === previousWidth ? stableFrames + 1 : 0;
          previousWidth = width;
          if (stableFrames >= STABLE_FRAMES) resolve(width);
          else requestAnimationFrame(measure);
        };
        requestAnimationFrame(measure);
      }),
  );
}

test.describe('サイドバーの幅', () => {
  test('画面が狭いほど、開いているサイドバーも細くなる', async ({ loggedInPage: page }) => {
    const narrow = await menuWidthAt(page, 600);
    const middle = await menuWidthAt(page, 850);
    const wide = await menuWidthAt(page, 1280);

    expect(middle).toBeGreaterThan(narrow);
    expect(wide).toBeGreaterThan(middle);
  });

  test('どの画面幅でも、メニューの文字が折り返さず最後まで見える', async ({
    loggedInPage: page,
  }) => {
    for (const width of [600, 700, 850, 1024, 1280]) {
      await menuWidthAt(page, width);
      for (const name of MENU_NAMES) {
        await expect(async () => {
          const button = page.getByRole('button', { name, exact: true });
          const buttonBox = await button.boundingBox();
          const text = await button.getByText(name, { exact: true }).evaluate((element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            const rect = range.getBoundingClientRect();
            const clipped = element.scrollWidth > element.clientWidth;
            const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
            return { right: rect.right, clipped, lines: Math.round(rect.height / lineHeight) };
          });
          if (!buttonBox) throw new Error(`${name} の位置を取得できませんでした`);
          const label = `画面幅 ${width}px の「${name}」`;
          expect(text.clipped, `${label}が途中で切れている`).toBe(false);
          expect(text.lines, `${label}の行数`).toBe(1);
          expect(text.right, `${label}の右端`).toBeLessThanOrEqual(buttonBox.x + buttonBox.width);
        }).toPass({ timeout: 5000 });
      }
    }
  });
});
