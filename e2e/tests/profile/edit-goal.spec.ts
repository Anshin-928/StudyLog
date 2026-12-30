// プロフィールの編集画面から目標を設定する
import type { Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';
import { notification } from '../../helpers/notification';
import { createSupabaseAdmin } from '../../helpers/supabaseAdmin';

type Goal = { goal_group: string; goal_category: string };

// 登録済みの目標を1件用意する
async function createGoal(userId: string, goal: Goal): Promise<void> {
  const { error } = await createSupabaseAdmin()
    .from('user_goals')
    .insert({ user_id: userId, ...goal });
  if (error) throw new Error(`目標の作成に失敗しました: ${error.message}`);
}

async function findGoals(userId: string): Promise<Goal[]> {
  const { data, error } = await createSupabaseAdmin()
    .from('user_goals')
    .select('goal_group, goal_category')
    .eq('user_id', userId);
  if (error) throw new Error(`目標の取得に失敗しました: ${error.message}`);
  return data;
}

// 編集画面で「その他」の目標を追加する（保存はしない）
async function addOtherGoal(page: Page, goalGroup: string): Promise<void> {
  await page.getByRole('button', { name: '目標を追加' }).click();
  await page.getByRole('button', { name: 'その他' }).click();
  await page.getByLabel('目標を入力').fill(goalGroup);
  await page.getByRole('button', { name: '追加', exact: true }).click();
}

test.describe('目標の設定', () => {
  test('高校受験の目標を追加して保存すると、プロフィールとDBに反映される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const goalGroup = `志望校 ${testUser.id}`;

    await page.goto('/profile/edit');
    await page.getByRole('button', { name: '目標を追加' }).click();
    await page.getByRole('button', { name: '高校受験' }).click();
    await page.getByLabel('志望校を入力').fill(goalGroup);
    await page.getByRole('button', { name: '追加', exact: true }).click();
    await page.getByRole('button', { name: '保存' }).click();

    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByText(goalGroup)).toBeVisible();
    // 目標は user_goals に保存し、先頭の目標は profiles にも保存する（ホームの目標タブが使う）
    const expected = { goal_group: goalGroup, goal_category: 'high_school' };
    expect(await findGoals(testUser.id)).toEqual([expected]);
    const profile = await createSupabaseAdmin()
      .from('profiles')
      .select('goal_group, goal_category')
      .eq('id', testUser.id)
      .single();
    expect(profile.data).toEqual(expected);
  });

  test('登録済みの目標がある状態で目標を追加して保存すると、両方がDBに残る', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const existing = { goal_group: `登録済み ${testUser.id}`, goal_category: 'university' };
    const added = { goal_group: `追加 ${testUser.id}`, goal_category: 'other' };
    await createGoal(testUser.id, existing);

    await page.goto('/profile/edit');
    await expect(page.getByText(existing.goal_group)).toBeVisible();
    await addOtherGoal(page, added.goal_group);
    await page.getByRole('button', { name: '保存' }).click();

    await expect(page).toHaveURL(/\/profile$/);
    const goals = await findGoals(testUser.id);
    expect(goals).toHaveLength(2);
    expect(goals).toEqual(expect.arrayContaining([existing, added]));
  });

  test('目標の保存に失敗しても、登録済みの目標はDBに残る', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const existing = { goal_group: `登録済み ${testUser.id}`, goal_category: 'university' };
    const addedGroup = `追加 ${testUser.id}`;
    await createGoal(testUser.id, existing);
    // 追加する目標のカテゴリを、DBの制約が拒否する値に書き換えて送る。応答の差し替えではなくDBに実際に拒否させ、
    // 登録済みの目標を消した後に追加だけが失敗する状況を作る
    let rejected = false;
    await page.route('**/rest/v1/**', async (route) => {
      const body = route.request().postData();
      if (!body?.includes(addedGroup)) return route.fallback();
      rejected = true;
      await route.continue({ postData: body.replace('"other"', '"invalid"') });
    });

    await page.goto('/profile/edit');
    await expect(page.getByText(existing.goal_group)).toBeVisible();
    await addOtherGoal(page, addedGroup);
    await page.getByRole('button', { name: '保存' }).click();

    await expect(notification(page)).toHaveText('保存に失敗しました。');
    expect(rejected).toBe(true);
    expect(await findGoals(testUser.id)).toEqual([existing]);
  });
});
