// ホームのタイムライン（フォロータブ・目標タブ）の表示
// 記録・フォロー・いいねは前提のデータなので、画面から作らず DB に直接用意する。
// 取得の方法（通信の回数・順番など）は変わりうるため、画面に見える結果だけで確かめる。
// 例外は「目標タブを開くまで取得しない」ことで、画面には表れないので通信を見て確かめる
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';
import { createMaterial, createStudyLog } from '../../helpers/studyLog';
import { createSupabaseAdmin } from '../../helpers/supabaseAdmin';
import { notification } from '../../helpers/notification';
import { chooseTimelineItemMenu, timelineItem } from '../../helpers/timeline';

type ProfileInput = { display_name?: string; is_public?: boolean; goal_group?: string };

async function updateProfile(userId: string, input: ProfileInput): Promise<void> {
  const { error } = await createSupabaseAdmin().from('profiles').update(input).eq('id', userId);
  if (error) throw new Error(`プロフィールの更新に失敗しました: ${error.message}`);
}

async function follow(
  followerId: string,
  followingId: string,
  status: 'accepted' | 'pending',
): Promise<void> {
  const { error } = await createSupabaseAdmin()
    .from('follows')
    .insert({ follower_id: followerId, following_id: followingId, status });
  if (error) throw new Error(`フォローの作成に失敗しました: ${error.message}`);
}

async function like(studyLogId: string, userIds: string[]): Promise<void> {
  const { error } = await createSupabaseAdmin()
    .from('likes')
    .insert(userIds.map((userId) => ({ user_id: userId, study_log_id: studyLogId })));
  if (error) throw new Error(`いいねの作成に失敗しました: ${error.message}`);
}

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000);

// タイムラインに並ぶ記録が、指定したメモの記録だけで、順番も同じであることを確かめる
async function expectTimeline(page: Page, memos: string[]): Promise<void> {
  await expect(page.getByRole('article')).toHaveText(memos.map((memo) => new RegExp(memo)));
}

// いいねの件数は、カードの中で数字だけの文字として表示される。0件のときは何も表示されない
async function expectLikes(
  item: Locator,
  expected: { count: number; likedByMe: boolean },
): Promise<void> {
  await expect(item.getByRole('button', { name: 'いいね' })).toHaveAttribute(
    'aria-pressed',
    String(expected.likedByMe),
  );
  await expect(item.getByText(/^\d+$/)).toHaveText(
    expected.count === 0 ? [] : [String(expected.count)],
  );
}

// 同じ目標のユーザーを探す通信（目標タブのための取得の最初の1本）を記録する
function recordGoalTimelineRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).searchParams.has('goal_group')) urls.push(request.url());
  });
  return urls;
}

test.describe('タイムラインの表示', () => {
  test('フォロータブに、自分とフォロー中のユーザーの記録だけが新しい順に並ぶ', async ({
    loggedInPage: page,
    testUser,
    createOtherUser,
  }) => {
    const followed = await createOtherUser();
    const stranger = await createOtherUser();
    const requested = await createOtherUser();
    const myName = `自分 ${testUser.id}`;
    const followedName = `フォロー中 ${followed.id}`;
    await updateProfile(testUser.id, { display_name: myName });
    await updateProfile(followed.id, { display_name: followedName });
    await follow(testUser.id, followed.id, 'accepted');
    // 公開ユーザーの記録は RLS では隠れない。承認待ちが除かれることを確かめるため、公開のままにする
    await follow(testUser.id, requested.id, 'pending');

    const myMaterial = `自分の教材 ${testUser.id}`;
    const followedMaterial = `フォロー中の教材 ${followed.id}`;
    const myMaterialId = await createMaterial(testUser.id, myMaterial);
    const followedMaterialId = await createMaterial(followed.id, followedMaterial);

    const newestMemo = `フォロー中の新しい記録 ${followed.id}`;
    const myMemo = `自分の記録 ${testUser.id}`;
    const oldestMemo = `フォロー中の古い記録 ${followed.id}`;
    // 作成した順に並んでいるだけでは通らないよう、学習日時とは違う順番で作る
    const myLogId = await createStudyLog(testUser.id, {
      memo: myMemo,
      materialId: myMaterialId,
      studyDatetime: hoursAgo(3),
    });
    const newestLogId = await createStudyLog(followed.id, {
      memo: newestMemo,
      materialId: followedMaterialId,
      studyDatetime: hoursAgo(1),
    });
    await createStudyLog(followed.id, {
      memo: oldestMemo,
      materialId: followedMaterialId,
      studyDatetime: hoursAgo(5),
    });
    await createStudyLog(stranger.id, {
      memo: `フォローしていない人の記録 ${stranger.id}`,
      studyDatetime: hoursAgo(2),
    });
    await createStudyLog(requested.id, {
      memo: `承認待ちの人の記録 ${requested.id}`,
      studyDatetime: hoursAgo(4),
    });
    await like(myLogId, [followed.id]);
    await like(newestLogId, [stranger.id, requested.id]);

    await page.goto('/home');

    await expectTimeline(page, [newestMemo, myMemo, oldestMemo]);
    const expectedItems = [
      { memo: newestMemo, name: followedName, material: followedMaterial, count: 2 },
      { memo: myMemo, name: myName, material: myMaterial, count: 1 },
      { memo: oldestMemo, name: followedName, material: followedMaterial, count: 0 },
    ];
    for (const { memo, name, material, count } of expectedItems) {
      const item = timelineItem(page, memo);
      await expect(item.getByText(name, { exact: true })).toBeVisible();
      await expect(item.getByText(material, { exact: true })).toBeVisible();
      await expectLikes(item, { count, likedByMe: false });
    }
  });

  test('フォロータブで、自分がいいねした記録だけが「いいね」済みになり、全員分の件数が出る', async ({
    loggedInPage: page,
    testUser,
    createOtherUser,
  }) => {
    const other1 = await createOtherUser();
    const other2 = await createOtherUser();
    const cases = [
      { memo: `自分だけがいいね ${testUser.id}`, likedBy: [testUser.id] },
      { memo: `他人だけがいいね ${testUser.id}`, likedBy: [other1.id, other2.id] },
      { memo: `全員がいいね ${testUser.id}`, likedBy: [other1.id, testUser.id, other2.id] },
    ];
    for (const { memo, likedBy } of cases) {
      await like(await createStudyLog(testUser.id, { memo }), likedBy);
    }

    await page.goto('/home');

    for (const { memo, likedBy } of cases) {
      await expectLikes(timelineItem(page, memo), {
        count: likedBy.length,
        likedByMe: likedBy.includes(testUser.id),
      });
    }
  });

  test('目標タブに、同じ目標の公開ユーザーの記録だけが表示される', async ({
    loggedInPage: page,
    testUser,
    createOtherUser,
  }) => {
    const publicUser = await createOtherUser();
    const privateUser = await createOtherUser();
    // 並列実行中の別テストのユーザーと同じ目標にならないよう一意にする
    const goalGroup = `目標 ${testUser.id}`;
    const publicName = `公開ユーザー ${publicUser.id}`;
    await updateProfile(testUser.id, { goal_group: goalGroup });
    await updateProfile(publicUser.id, { goal_group: goalGroup, display_name: publicName });
    await updateProfile(privateUser.id, { goal_group: goalGroup, is_public: false });
    // フォローが承認されていれば、非公開ユーザーの記録も RLS では読める。それでも目標タブには出ないことを確かめる
    await follow(testUser.id, privateUser.id, 'accepted');

    const material = `公開ユーザーの教材 ${publicUser.id}`;
    const publicMemo = `公開ユーザーの記録 ${publicUser.id}`;
    const privateMemo = `非公開ユーザーの記録 ${privateUser.id}`;
    const publicLogId = await createStudyLog(publicUser.id, {
      memo: publicMemo,
      materialId: await createMaterial(publicUser.id, material),
    });
    await createStudyLog(privateUser.id, { memo: privateMemo });
    await like(publicLogId, [testUser.id, privateUser.id]);

    await page.goto('/home');
    // 非公開ユーザーの記録を読める状態であること（読めないせいで目標タブに出ないのではないこと）を先に確かめる
    await expectTimeline(page, [privateMemo]);
    await page.getByRole('tab', { name: '目標' }).click();

    await expectTimeline(page, [publicMemo]);
    const item = timelineItem(page, publicMemo);
    await expect(item.getByText(publicName, { exact: true })).toBeVisible();
    await expect(item.getByText(material, { exact: true })).toBeVisible();
    await expectLikes(item, { count: 2, likedByMe: true });
  });

  test('目標タブの記録は、タブを開くまで取得しない', async ({ loggedInPage: page, testUser }) => {
    const memo = `自分の記録 ${testUser.id}`;
    await updateProfile(testUser.id, { goal_group: `目標 ${testUser.id}` });
    await createStudyLog(testUser.id, { memo });
    const goalRequests = recordGoalTimelineRequests(page);

    await page.goto('/home');
    await expect(timelineItem(page, memo)).toBeVisible();
    // 遅れて始まる取得を見逃さないよう、画面を開いたときの通信がすべて終わるのを待つ
    await page.waitForLoadState('networkidle');
    expect(goalRequests).toEqual([]);

    await page.getByRole('tab', { name: '目標' }).click();
    await expect(page.getByText('1件の記録')).toBeVisible();
    await expect(timelineItem(page, memo)).toBeVisible();
    // 記録の対象の通信が正しいこと（URL の変更で何も記録されなくなっていないこと）を確かめる
    expect(goalRequests).not.toEqual([]);
  });

  test('目標タブを開く前に記録を削除しても、目標タブの記録は取得しない', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const targetMemo = `削除する記録 ${testUser.id}`;
    const keptMemo = `残す記録 ${testUser.id}`;
    await updateProfile(testUser.id, { goal_group: `目標 ${testUser.id}` });
    await createStudyLog(testUser.id, { memo: targetMemo });
    await createStudyLog(testUser.id, { memo: keptMemo, studyDatetime: hoursAgo(1) });
    const goalRequests = recordGoalTimelineRequests(page);

    await page.goto('/home');
    await chooseTimelineItemMenu(page, targetMemo, '削除');
    await page
      .getByRole('dialog', { name: '記録を削除' })
      .getByRole('button', { name: '削除' })
      .click();
    await expect(notification(page)).toHaveText('記録を削除しました。');
    // 削除後の一覧の取り直し（目標タブの取得も、するならここで同時に始まる）が終わるのを待つ
    await expectTimeline(page, [keptMemo]);
    expect(goalRequests).toEqual([]);

    await page.getByRole('tab', { name: '目標' }).click();
    await expect(page.getByText('1件の記録')).toBeVisible();
    await expectTimeline(page, [keptMemo]);
  });

  test('いいねの送信中に目標タブを開き、その後に送信が失敗しても、件数は元のまま正しい', async ({
    loggedInPage: page,
    testUser,
    createOtherUser,
  }) => {
    const other1 = await createOtherUser();
    const other2 = await createOtherUser();
    const memo = `自分の記録 ${testUser.id}`;
    await updateProfile(testUser.id, { goal_group: `目標 ${testUser.id}` });
    await like(await createStudyLog(testUser.id, { memo }), [other1.id, other2.id]);
    // いいねの送信を途中で止めておき、後で通信エラーにする
    let failLike = () => {};
    const likeHeld = new Promise<void>((resolve) => (failLike = resolve));
    await page.route('**/rest/v1/likes*', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      await likeHeld;
      await route.abort();
    });

    await page.goto('/home');
    const item = timelineItem(page, memo);
    await item.getByRole('button', { name: 'いいね' }).click();
    await expectLikes(item, { count: 3, likedByMe: true });
    await page.getByRole('tab', { name: '目標' }).click();
    await expect(page.getByText('1件の記録')).toBeVisible();
    failLike();

    await expectLikes(item, { count: 2, likedByMe: false });
    // 失敗が画面に反映される前の表示を見ていないことを、フォロータブでも確かめる
    await page.getByRole('tab', { name: 'フォロー' }).click();
    await expectLikes(item, { count: 2, likedByMe: false });
    await page.getByRole('tab', { name: '目標' }).click();
    await expectLikes(item, { count: 2, likedByMe: false });
  });

  test('目標タブの取得中にいいねの送信が終わっても、目標タブに「いいね」済みで表示される', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const memo = `自分の記録 ${testUser.id}`;
    await updateProfile(testUser.id, { goal_group: `目標 ${testUser.id}` });
    await createStudyLog(testUser.id, { memo });
    // 目標タブの取得がいいねの保存より先にDBを読み、その応答がいいねの応答より後に届く順番にする
    let sendLike = () => {};
    const likeHeld = new Promise<void>((resolve) => (sendLike = resolve));
    const likeSaved = page.waitForResponse(
      (response) =>
        response.url().includes('/rest/v1/likes') && response.request().method() === 'POST',
    );
    await page.route('**/rest/v1/likes*', async (route) => {
      const method = route.request().method();
      if (method === 'POST') {
        await likeHeld;
        await route.continue();
      } else if (method === 'GET') {
        const responseBeforeLike = await route.fetch();
        sendLike();
        await (await likeSaved).finished();
        await route.fulfill({ response: responseBeforeLike });
      } else {
        await route.fallback();
      }
    });

    await page.goto('/home');
    const item = timelineItem(page, memo);
    await item.getByRole('button', { name: 'いいね' }).click();
    await expectLikes(item, { count: 1, likedByMe: true });
    await page.getByRole('tab', { name: '目標' }).click();

    await expect(page.getByText('1件の記録')).toBeVisible();
    await expectLikes(item, { count: 1, likedByMe: true });
  });

  test('記録の削除中に目標タブを開いても、削除が終わると目標タブから消える', async ({
    loggedInPage: page,
    testUser,
  }) => {
    const targetMemo = `削除する記録 ${testUser.id}`;
    const keptMemo = `残す記録 ${testUser.id}`;
    await updateProfile(testUser.id, { goal_group: `目標 ${testUser.id}` });
    await createStudyLog(testUser.id, { memo: targetMemo });
    await createStudyLog(testUser.id, { memo: keptMemo, studyDatetime: hoursAgo(1) });
    // 削除の送信を途中で止めておく
    let sendDelete = () => {};
    const deleteHeld = new Promise<void>((resolve) => (sendDelete = resolve));
    await page.route('**/rest/v1/study_logs*', async (route) => {
      if (route.request().method() !== 'DELETE') return route.fallback();
      await deleteHeld;
      await route.continue();
    });

    await page.goto('/home');
    await chooseTimelineItemMenu(page, targetMemo, '削除');
    const dialog = page.getByRole('dialog', { name: '記録を削除' });
    await dialog.getByRole('button', { name: '削除' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('tab', { name: '目標' }).click();
    await expectTimeline(page, [targetMemo, keptMemo]);
    sendDelete();

    await expect(notification(page)).toHaveText('記録を削除しました。');
    await expectTimeline(page, [keptMemo]);
  });

  test('目標が未設定なら、目標タブに「目標が設定されていません」と表示される', async ({
    loggedInPage: page,
  }) => {
    await page.getByRole('tab', { name: '目標' }).click();

    await expect(page.getByText('目標が設定されていません')).toBeVisible();
  });
});
