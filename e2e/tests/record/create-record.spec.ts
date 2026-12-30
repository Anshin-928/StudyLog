import { test, expect } from '../../helpers/fixtures';
import { jstDateInput, jstNoonDaysAgo } from '../../helpers/date';

test.describe('記録の追加', () => {
  test('記録を追加するとホームのタイムラインに表示される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    // 他ユーザーの記録も表示される画面で並列実行中の別テストの記録と衝突しないよう一意にする
    const memo = `e2eテストの記録メモ ${testUser.id}`;

    await page.goto('/record');
    await page.getByText('教材を選択').first().click();
    await page.getByText('「教材なし」として記録します').click();
    await page.getByPlaceholder('要点・ひとことメモ').fill(memo);
    await page.getByRole('main').getByRole('button', { name: '記録する' }).click();
    await expect(page).toHaveURL(/\/report$/);

    await page.goto('/home');
    await expect(page.getByText(memo)).toBeVisible();
  });

  test('日付・時刻の選択で、未来の日時は決定できない', async ({ loggedInPage: page }) => {
    await page.goto('/record');
    await page
      .getByRole('main')
      .getByText(/^\d+年\d+月\d+日 \d+:\d+$/)
      .click();

    const dateDialog = page.getByRole('dialog', { name: '日付・時刻を選択' });
    const confirm = dateDialog.getByRole('button', { name: '決定' });
    await dateDialog.getByLabel('日付', { exact: true }).fill(jstDateInput(jstNoonDaysAgo(-1)));

    await expect(dateDialog.getByRole('alert')).toHaveText('未来の日時は選択できません');
    await expect(confirm).toBeDisabled();

    // 過去の日付に直せば決定できる
    await dateDialog.getByRole('button', { name: '昨日' }).click();
    await expect(dateDialog.getByRole('alert')).toHaveCount(0);
    await confirm.click();
    await expect(dateDialog).toBeHidden();
  });
});
