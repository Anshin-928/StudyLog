// 連続学習日数（ヘッダーの炎のアイコンの数字と、押すと開くダイアログ）
import { test, expect } from '../../helpers/fixtures';
import { createManyStudyLogs, createStudyLog } from '../../helpers/studyLog';
import { jstNoonDaysAgo } from '../../helpers/date';

test.describe('連続学習日数の表示', () => {
  test('記録が1000件を超えていても、最近の記録がヘッダーの連続日数に数えられる', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await createManyStudyLogs(testUser.id, 1000, jstNoonDaysAgo(100));
    await createStudyLog(testUser.id, { memo: '一昨日の記録', studyDatetime: jstNoonDaysAgo(2) });
    await createStudyLog(testUser.id, { memo: '昨日の記録', studyDatetime: jstNoonDaysAgo(1) });

    await page.goto('/report');

    await expect(
      page.getByRole('banner').getByRole('button', { name: '2', exact: true }),
    ).toBeVisible();
  });

  test('記録が1000件を超えていても、最近の記録がダイアログの連続日数に数えられる', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await createManyStudyLogs(testUser.id, 1000, jstNoonDaysAgo(100));
    await createStudyLog(testUser.id, { memo: '一昨日の記録', studyDatetime: jstNoonDaysAgo(2) });
    await createStudyLog(testUser.id, { memo: '昨日の記録', studyDatetime: jstNoonDaysAgo(1) });

    await page.goto('/report');
    await page.getByRole('banner').getByRole('button', { name: /^\d+$/ }).click();

    await expect(page.getByRole('dialog').getByText('2日 連続達成！')).toBeVisible();
  });
});
