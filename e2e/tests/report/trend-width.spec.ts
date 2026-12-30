// 画面が狭くても、学習時間の推移のグラフが途中で切れずに見えること
import type { Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';
import { createMaterial, createStudyLog } from '../../helpers/studyLog';
import { jstDayLabel, jstNoonDaysAgo } from '../../helpers/date';

const DAYS_AGO = [6, 5, 4, 3, 2, 1, 0];
// サイドバーが開いて表示される幅
const WIDTHS = [600, 700, 790, 1024];
// 縦のスクロールなしでグラフ全体が入る高さ
const HEIGHT = 1200;

async function openReport(page: Page, userId: string) {
  const materialId = await createMaterial(userId, `推移の教材 ${userId}`);
  await Promise.all(
    // 今日の正午は未来のことがあるため、昨日までの記録を作る
    DAYS_AGO.filter((n) => n > 0).map((n) =>
      createStudyLog(userId, {
        memo: `${n}日前の記録`,
        materialId,
        studyDatetime: jstNoonDaysAgo(n),
        durationMinutes: 630,
      }),
    ),
  );
  await page.setViewportSize({ width: 1280, height: HEIGHT });
  await page.goto('/report');
  await expect(page.getByText('学習時間の推移')).toBeVisible();
}

// 7日分の日付が、親の要素に隠されずに全部見えていること
async function expectAllDaysVisible(page: Page) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    for (const daysAgo of DAYS_AGO) {
      const label = jstDayLabel(jstNoonDaysAgo(daysAgo));
      await expect(
        page.getByRole('table').getByRole('cell').filter({ hasText: label }),
        `画面幅 ${width}px の「${label}」`,
      ).toBeInViewport({ ratio: 0.99 });
    }
  }
}

// 「10時間30分」の文字どうしが重なっている組の数（文字そのものの範囲で比べる）
async function countOverlaps(page: Page) {
  return page
    .getByRole('table')
    .getByText('10時間30分', { exact: true })
    .evaluateAll((elements) => {
      const rects = elements.map((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect();
      });
      if (rects.length === 0) throw new Error('学習時間の文字を取得できませんでした');
      return rects.flatMap((a, i) =>
        rects
          .slice(i + 1)
          .filter(
            (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
          ),
      ).length;
    });
}

test.describe('学習時間の推移のグラフの幅', () => {
  test('最初の画面のグラフは、画面が狭くても7日分がすべて見える', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await openReport(page, testUser.id);

    await expectAllDaysVisible(page);
  });

  test('詳細画面のグラフは、画面が狭くても7日分がすべて見える', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await openReport(page, testUser.id);
    await page.getByText('学習時間の推移').click();
    await expect(page.getByText('教材別の割合')).toBeHidden();

    await expectAllDaysVisible(page);
  });

  test('画面が狭くても、隣り合う日の学習時間の文字が重ならない', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await openReport(page, testUser.id);

    for (const view of ['最初の画面', '詳細画面']) {
      if (view === '詳細画面') {
        await page.getByText('学習時間の推移').click();
        await expect(page.getByText('教材別の割合')).toBeHidden();
      }
      for (const width of [375, ...WIDTHS]) {
        await page.setViewportSize({ width, height: HEIGHT });
        await expect
          .poll(() => countOverlaps(page), {
            message: `${view}・画面幅 ${width}px で重なっている組の数`,
          })
          .toBe(0);
      }
    }
  });
});
