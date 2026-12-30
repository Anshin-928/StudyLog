// レポートの最初の画面（学習時間の推移・教材別の割合・教材ランキング）に表示する期間
// 期間の細かい境目は reportUtils.test.ts で確かめている。ここでは画面に反映されることを確かめる
import { test, expect } from '../../helpers/fixtures';
import { createManyStudyLogs, createMaterial, createStudyLog } from '../../helpers/studyLog';
import { jstDayLabel, jstNoonDaysAgo } from '../../helpers/date';

test.describe('レポートの最初の画面', () => {
  test('直近7日間に記録がなければ、最後の記録の翌日までの7日間が3つのグラフに表示される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const materialName = `前回の教材 ${testUser.id}`;
    const olderMaterialName = `期間より前の教材 ${testUser.id}`;
    await createStudyLog(testUser.id, {
      memo: '最後の記録',
      materialId: await createMaterial(testUser.id, materialName),
      studyDatetime: jstNoonDaysAgo(40),
      durationMinutes: 90,
    });
    // 表示する期間（45日前〜39日前）の前日
    await createStudyLog(testUser.id, {
      memo: '期間より前の記録',
      materialId: await createMaterial(testUser.id, olderMaterialName),
      studyDatetime: jstNoonDaysAgo(46),
      durationMinutes: 30,
    });

    await page.goto('/report');

    // 推移: 日付の行。左右の端は余白のセル
    const dateCells = page.getByRole('table').getByRole('row').last().getByRole('cell');
    await expect(dateCells).toHaveText([
      '',
      ...[45, 44, 43, 42, 41, 40, 39].map((n) => jstDayLabel(jstNoonDaysAgo(n))),
      '',
    ]);
    await expect(page.getByRole('table').getByText('1時間30分').last()).toBeVisible();
    // 割合の凡例とランキングの両方に出る
    await expect(page.getByText(materialName)).toHaveCount(2);
    await expect(page.getByText(olderMaterialName)).toHaveCount(0);
  });

  test('表示期間に学習時間のない記録しかなければ、学習時間の記録がないことが3つのグラフに表示される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    await createStudyLog(testUser.id, {
      memo: '学習時間を入力していない記録',
      studyDatetime: jstNoonDaysAgo(1),
      durationMinutes: null,
    });

    await page.goto('/report');

    await expect(page.getByText('この期間の学習時間の記録はありません')).toHaveCount(3);
  });

  for (const title of ['学習時間の推移', '教材別の割合']) {
    test(`直近7日間に記録がなければ、「${title}」の詳細には今日までの期間が表示され、記録がないことがわかる`, async ({
      loggedInPage: page,
      testUser,
    }) => {
      const materialName = `前回の教材 ${testUser.id}`;
      await createStudyLog(testUser.id, {
        memo: '最後の記録',
        materialId: await createMaterial(testUser.id, materialName),
        studyDatetime: jstNoonDaysAgo(40),
        durationMinutes: 90,
      });

      await page.goto('/report');
      await expect(page.getByText(materialName)).toHaveCount(2);
      await page.getByText(title).click();

      const today = new Intl.DateTimeFormat('ja-JP', {
        timeZone: 'Asia/Tokyo',
        month: 'long',
        day: 'numeric',
      }).format(jstNoonDaysAgo(0));
      await expect(page.getByText(new RegExp(`${today}$`))).toBeVisible();
      await expect(page.getByText('この期間の記録はありません')).toBeVisible();
    });
  }

  test('記録が1000件を超えていても、最後の記録がグラフに表示される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const materialName = `最後に使った教材 ${testUser.id}`;
    await createManyStudyLogs(testUser.id, 1000, jstNoonDaysAgo(100));
    await createStudyLog(testUser.id, {
      memo: '1001件目の記録',
      materialId: await createMaterial(testUser.id, materialName),
      studyDatetime: jstNoonDaysAgo(1),
      durationMinutes: 90,
    });

    await page.goto('/report');

    await expect(page.getByText(materialName)).toHaveCount(2);
  });
});
