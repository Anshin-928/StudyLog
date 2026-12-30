// タブの下線（選択中のタブを示す線）の位置
// 下線には role も文字もなく、ユーザーから見える情報では取得できないため、data-testid で取得する
import type { Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';

// 下線とタブの端のずれの上限。小数の丸めの分だけ許す
const MAX_GAP_PX = 1;

// ホームのタブの幅が変わり始めてから止まるまで、下線と選択中のタブの端のずれを毎フレーム測り、最大値を返す
async function maxGapWhileTabResizes(page: Page, resize: () => Promise<void>) {
  const tab = await page.getByRole('tab', { selected: true }).elementHandle();
  const indicator = await page.getByTestId('tab-indicator').elementHandle();
  if (!tab || !indicator) throw new Error('タブか下線を取得できませんでした');

  const measuring = await page.evaluateHandle(
    ([tab, indicator]) => {
      const STABLE_FRAMES = 10;
      const initialWidth = tab.getBoundingClientRect().width;
      const result = new Promise<number>((resolve) => {
        let maxGap = 0;
        let previousWidth = initialWidth;
        let stableFrames = 0;
        const measure = () => {
          const t = tab.getBoundingClientRect();
          const i = indicator.getBoundingClientRect();
          maxGap = Math.max(maxGap, Math.abs(t.left - i.left), Math.abs(t.right - i.right));
          stableFrames = t.width === previousWidth ? stableFrames + 1 : 0;
          previousWidth = t.width;
          if (t.width !== initialWidth && stableFrames >= STABLE_FRAMES) resolve(maxGap);
          else requestAnimationFrame(measure);
        };
        requestAnimationFrame(measure);
      });
      // Promise のまま返すと完了まで待ってしまうので、オブジェクトに包む
      return { result };
    },
    [tab, indicator] as const,
  );
  await resize();
  return measuring.evaluate(({ result }) => result);
}

async function expectIndicatorUnderSelectedTab(page: Page, name: string) {
  await expect(async () => {
    const tab = await page.getByRole('tab', { name, selected: true }).boundingBox();
    const indicator = await page.getByTestId('tab-indicator').boundingBox();
    if (!tab || !indicator) throw new Error('タブか下線の位置を取得できませんでした');
    expect(Math.abs(indicator.x - tab.x)).toBeLessThanOrEqual(MAX_GAP_PX);
    expect(Math.abs(indicator.width - tab.width)).toBeLessThanOrEqual(MAX_GAP_PX);
  }).toPass({ timeout: 5_000 });
}

test.describe('タブの下線', () => {
  test('別のタブを選ぶと、選んだタブの下に移る', async ({ loggedInPage: page }) => {
    await page.goto('/home');
    await expectIndicatorUnderSelectedTab(page, 'フォロー');

    await page.getByRole('tab', { name: '目標' }).click();

    await expectIndicatorUnderSelectedTab(page, '目標');
  });

  test('サイドバーを開閉している間も、選択中のタブとずれない', async ({ loggedInPage: page }) => {
    await page.goto('/home');
    // 右側のタブを選び、幅だけでなく左端の位置も変わるようにする
    await page.getByRole('tab', { name: '目標' }).click();
    await expectIndicatorUnderSelectedTab(page, '目標');
    // サイドバーの開閉ボタンには名前がないため、ヘッダーの先頭のボタンとして取得する
    const toggleButton = page.getByRole('banner').getByRole('button').first();

    const gapOnClose = await maxGapWhileTabResizes(page, () => toggleButton.click());
    await expectIndicatorUnderSelectedTab(page, '目標');
    const gapOnOpen = await maxGapWhileTabResizes(page, () => toggleButton.click());

    expect(gapOnClose).toBeLessThanOrEqual(MAX_GAP_PX);
    expect(gapOnOpen).toBeLessThanOrEqual(MAX_GAP_PX);
  });

  test('ウィンドウの横幅を変えている間も、選択中のタブとずれない', async ({
    loggedInPage: page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/home');
    await page.getByRole('tab', { name: '目標' }).click();
    await expectIndicatorUnderSelectedTab(page, '目標');

    const gap = await maxGapWhileTabResizes(page, () =>
      page.setViewportSize({ width: 900, height: 720 }),
    );

    expect(gap).toBeLessThanOrEqual(MAX_GAP_PX);
  });
});
