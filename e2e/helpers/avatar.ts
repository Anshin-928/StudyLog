// プロフィール画像（Storage の avatars バケット）の確認・削除
// アプリは `<ユーザーID>_<時刻>.<拡張子>` という名前で、フォルダを分けずに保存する。
// Storage のファイルはユーザー削除では消えないため、fixtures.ts の avatars fixture でテスト終了時に削除する
import { createSupabaseAdmin } from './supabaseAdmin';

const BUCKET = 'avatars';

async function listAvatarNames(userId: string): Promise<string[]> {
  const { data, error } = await createSupabaseAdmin()
    .storage.from(BUCKET)
    .list('', { limit: 1000, search: userId });
  if (error) throw new Error(`プロフィール画像の一覧の取得に失敗しました: ${error.message}`);
  return data.map((file) => file.name).filter((name) => name.startsWith(`${userId}_`));
}

// プロフィールに保存されている画像の URL を返す
export async function findAvatarUrl(userId: string): Promise<string> {
  const { data, error } = await createSupabaseAdmin()
    .from('profiles')
    .select('avatar_url')
    .eq('id', userId)
    .single();
  if (error) throw new Error(`プロフィールの取得に失敗しました: ${error.message}`);
  if (!data.avatar_url) throw new Error('プロフィール画像が保存されていません');
  return data.avatar_url;
}

// ユーザーのプロフィール画像をすべて削除し、残っていないことまで確かめる
export async function removeAllAvatars(userId: string): Promise<void> {
  const names = await listAvatarNames(userId);
  if (names.length > 0) {
    const { error } = await createSupabaseAdmin().storage.from(BUCKET).remove(names);
    if (error) throw new Error(`プロフィール画像の削除に失敗しました: ${error.message}`);
  }
  const remaining = await listAvatarNames(userId);
  if (remaining.length > 0) {
    throw new Error(
      `プロフィール画像が ${remaining.length} 件削除できずに残っています (${userId})`,
    );
  }
}
