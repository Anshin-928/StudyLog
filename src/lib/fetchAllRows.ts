// src/lib/fetchAllRows.ts
// Supabase が1回に返す件数の上限（max_rows。ローカルの設定では1000件）を超える行を、分割してすべて取得する

const PAGE_SIZE = 1000;
// どの行の id よりも小さい UUID。最初のページもこの「次から」として取得する
const BEFORE_FIRST_ID = '00000000-0000-0000-0000-000000000000';

interface Page<T, E> {
  data: T[] | null;
  error: E | null;
  count: number | null;
}

/**
 * 全件を id の順に取得する。途中で失敗したら、欠けた結果を全件とみなさないよう data を null にして error を返す。
 *
 * 「何件目から」ではなく「最後に受け取った id の次から」取得する。件数で位置を決めると、取得の途中でほかの端末から
 * 記録が追加・削除されたときに位置がずれ、行が抜けたり重複したりする（範囲外の位置は416エラーにもなる）。
 *
 * fetchPage には `select('id, ...', { count: 'exact' })`・`.gt('id', afterId)`・`.order('id')`・`.limit(limit)` を
 * 付けたクエリを渡す。件数の上限は接続先の設定で変わり、返ってきた件数が limit より少ないことを
 * 「最後まで取得した」の判断に使えないため、残りの件数（count）と比べる
 */
export async function fetchAllRows<T extends { id: string }, E>(
  fetchPage: (afterId: string, limit: number) => PromiseLike<Page<T, E>>,
): Promise<{ data: T[] | null; error: E | null }> {
  const rows: T[] = [];
  let afterId = BEFORE_FIRST_ID;
  while (true) {
    const { data, error, count } = await fetchPage(afterId, PAGE_SIZE);
    if (error || !data) return { data: null, error };
    rows.push(...data);
    if (data.length === 0 || data.length >= (count ?? 0)) return { data: rows, error: null };
    afterId = data[data.length - 1].id;
  }
}
