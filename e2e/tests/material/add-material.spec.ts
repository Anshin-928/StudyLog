// 教材の追加
import { test, expect } from '../../helpers/fixtures';
import { notification } from '../../helpers/notification';

test.describe('教材の追加', () => {
  test('オリジナルの教材を登録すると、教材一覧に移り、追加したことが通知される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    // 並列実行中の別テストの教材と衝突しないよう一意にする
    const title = `オリジナルの教材 ${testUser.id}`;
    await page.goto('/materials/add-new-material');
    await page.getByRole('tab', { name: 'オリジナル教材を登録' }).click();
    await page.getByLabel('教材名 (必須)').fill(title);

    await page.getByRole('button', { name: 'この教材を登録する' }).click();

    await expect(page).toHaveURL('/materials');
    await expect(page.getByText(title)).toBeVisible();
    await expect(notification(page)).toHaveText('教材を追加しました。');
  });
});
