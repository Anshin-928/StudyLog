// 教材管理の一覧で、教材カードが幅に応じて並ぶこと
// カードの枠には role も名前もないため、カードの中の題名と、一覧と同じ幅のカテゴリの見出しの位置から確かめる
import type { Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';
import { createMaterial } from '../../helpers/studyLog';

// 小数の丸めの分だけ許す
const MAX_GAP_PX = 1;
// どの画面幅でも2行以上になる件数
const MATERIAL_COUNT = 14;

async function openMaterials(page: Page, userId: string) {
  await Promise.all(
    Array.from({ length: MATERIAL_COUNT }, (_, i) => createMaterial(userId, `幅の確認用教材${i}`)),
  );
  await page.goto('/materials');
  await expect(page.getByText(/^幅の確認用教材\d+$/)).toHaveCount(MATERIAL_COUNT);
}

// 1行目の題名の位置と、カテゴリの見出しの位置を取得する
async function measureFirstRow(page: Page) {
  const heading = await page.getByRole('heading', { name: 'カテゴリなし' }).boundingBox();
  const titles = await page.getByText(/^幅の確認用教材\d+$/).evaluateAll((elements) =>
    elements.map((element) => {
      const { left, right, top, height } = element.getBoundingClientRect();
      return { left, right, top, height };
    }),
  );
  if (!heading) throw new Error('カテゴリの見出しの位置を取得できませんでした');
  const firstTop = Math.min(...titles.map((title) => title.top));
  const row = titles.filter((title) => Math.abs(title.top - firstTop) <= MAX_GAP_PX);
  return { heading, row };
}

test.describe('教材一覧の表示', () => {
  test('スマホの幅では、教材カードが3列に並ぶ', async ({ loggedInPage: page, testUser }) => {
    await openMaterials(page, testUser.id);

    for (const width of [320, 375, 430]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(async () => {
        const { row } = await measureFirstRow(page);
        expect(row.length, `画面幅 ${width}px の列数`).toBe(3);
      }).toPass({ timeout: 5000 });
    }
  });

  test('どの画面幅でも、教材カードの列が一覧の右端まで届く', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await openMaterials(page, testUser.id);

    for (const width of [375, 599, 600, 700, 768, 900, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(async () => {
        const { heading, row } = await measureFirstRow(page);
        // カードの中の余白は左右で同じなので、列が右端まで届いていれば左右の空きが等しくなる
        const leftSpace = Math.min(...row.map((title) => title.left)) - heading.x;
        const rightSpace = heading.x + heading.width - Math.max(...row.map((title) => title.right));
        expect(
          Math.abs(rightSpace - leftSpace),
          `画面幅 ${width}px の右側の余り`,
        ).toBeLessThanOrEqual(MAX_GAP_PX);
      }).toPass({ timeout: 5000 });
    }
  });

  test('教材カードが大きくなると、題名の文字も大きくなる', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await openMaterials(page, testUser.id);
    const titleHeightAt = async (width: number) => {
      await page.setViewportSize({ width, height: 800 });
      const { row } = await measureFirstRow(page);
      return row[0].height;
    };

    // どちらもサイドバーが出る幅。題名の欄は3行分の高さなので、文字の大きさに比例する
    await expect(async () => {
      const narrow = await titleHeightAt(600);
      const wide = await titleHeightAt(1280);
      expect(wide).toBeGreaterThan(narrow);
    }).toPass({ timeout: 5000 });
  });
});
