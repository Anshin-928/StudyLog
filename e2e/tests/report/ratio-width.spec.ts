// 画面が狭くても、教材別の割合と教材ランキングが途中で切れずに見えること
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';
import { createMaterial, createStudyLog } from '../../helpers/studyLog';
import { jstNoonDaysAgo } from '../../helpers/date';

// サイドバーが開いて表示される幅
const WIDTHS = [600, 700, 790, 900, 1280];
// 縦のスクロールなしで全体が入る高さ
const HEIGHT = 1800;

// 10時間30分（75%）と3時間30分（25%）の2つの教材を記録して、レポートを開く
async function openReport(page: Page, userId: string) {
  const materialName = `大学への数学 新数学スタンダード演習 ${userId}`;
  const otherName = `ほかの教材 ${userId}`;
  for (const [name, durationMinutes] of [
    [materialName, 630],
    [otherName, 210],
  ] as const) {
    await createStudyLog(userId, {
      memo: `${name}の記録`,
      materialId: await createMaterial(userId, name),
      studyDatetime: jstNoonDaysAgo(1),
      durationMinutes,
    });
  }
  await page.setViewportSize({ width: 1280, height: HEIGHT });
  await page.goto('/report');
  // 割合の凡例とランキングの両方に出る
  await expect(page.getByText(materialName)).toHaveCount(2);
  return materialName;
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('要素の位置を取得できませんでした');
  return box;
}

// 一覧の1行目で、教材名の下に時間、右端に割合が、隠れずに見えていること
async function expectTwoLineRow(page: Page, materialName: string) {
  // 一覧は画面の最後にあるので、同じ文字のうち最後のものを取る
  const name = page.getByText(materialName).last();
  const time = page.getByText('10時間30分', { exact: true }).last();
  const percent = page.getByText('75%', { exact: true }).last();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    await expect(async () => {
      const [nameBox, timeBox, percentBox] = [
        await boxOf(name),
        await boxOf(time),
        await boxOf(percent),
      ];
      const label = `画面幅 ${width}px の`;
      expect(timeBox.y, `${label}時間の上端`).toBeGreaterThanOrEqual(nameBox.y + nameBox.height);
      expect(percentBox.x, `${label}割合の左端`).toBeGreaterThanOrEqual(nameBox.x + nameBox.width);
      for (const item of [name, time, percent]) {
        await expect(item).toBeInViewport({ ratio: 0.99, timeout: 500 });
      }
      // 教材名が数文字で切れない広さ（13px の文字で約7文字分）
      expect(nameBox.width, `${label}教材名の幅`).toBeGreaterThan(90);
    }).toPass({ timeout: 5000 });
  }
}

test.describe('教材別の割合・教材ランキングの幅', () => {
  test('画面が狭くても、円グラフの左右が切れない', async ({ loggedInPage: page, testUser }) => {
    await openReport(page, testUser.id);

    // 円グラフの図形には名前がないため、画面で唯一のグラフ（application）の中の図形をまとめて測る
    const chart = page.getByRole('application');
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: HEIGHT });
      await expect(async () => {
        const {
          overflow,
          width: pieWidth,
          height: pieHeight,
        } = await chart.evaluate((svg) => {
          const frame = svg.getBoundingClientRect();
          const shapes = [...svg.querySelectorAll('path')].map((p) => p.getBoundingClientRect());
          if (shapes.length === 0) throw new Error('円グラフの図形を取得できませんでした');
          const left = Math.min(...shapes.map((s) => s.left));
          const right = Math.max(...shapes.map((s) => s.right));
          const top = Math.min(...shapes.map((s) => s.top));
          const bottom = Math.max(...shapes.map((s) => s.bottom));
          return {
            overflow: Math.max(frame.left - left, right - frame.right),
            width: right - left,
            height: bottom - top,
          };
        });
        // 円は少しずつ描かれるので、描き終わって縦横が同じ大きさになってから測る
        expect(pieWidth).toBeGreaterThan(100);
        expect(Math.abs(pieWidth - pieHeight), '円の縦横の差').toBeLessThanOrEqual(1);
        expect(overflow, `画面幅 ${width}px の円グラフのはみ出し`).toBeLessThanOrEqual(0);
      }).toPass({ timeout: 5000 });
    }
  });

  test('横に並べると狭いときは縦に、広いときは横に並ぶ', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await openReport(page, testUser.id);
    const ratio = page.getByText('教材別の割合');
    const ranking = page.getByText('教材ランキング');

    await page.setViewportSize({ width: 600, height: HEIGHT });
    await expect(async () => {
      const [ratioBox, rankingBox] = [await boxOf(ratio), await boxOf(ranking)];
      expect(rankingBox.x).toBeCloseTo(ratioBox.x, 0);
      expect(rankingBox.y).toBeGreaterThan(ratioBox.y);
    }).toPass({ timeout: 5000 });

    await page.setViewportSize({ width: 1280, height: HEIGHT });
    await expect(async () => {
      const [ratioBox, rankingBox] = [await boxOf(ratio), await boxOf(ranking)];
      expect(rankingBox.y).toBeCloseTo(ratioBox.y, 0);
      expect(rankingBox.x).toBeGreaterThan(ratioBox.x);
    }).toPass({ timeout: 5000 });
  });

  test('教材ランキングは、教材名の下に時間、右端に割合が表示される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const materialName = await openReport(page, testUser.id);

    await expectTwoLineRow(page, materialName);
  });

  test('割合の詳細画面の一覧も、教材名の下に時間、右端に割合が表示される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const materialName = await openReport(page, testUser.id);
    await page.getByText('教材別の割合').click();
    await page.getByText('週', { exact: true }).click();
    await expect(page.getByText(materialName)).toHaveCount(1);

    await expectTwoLineRow(page, materialName);
  });
});
