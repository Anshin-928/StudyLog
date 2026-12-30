import { describe, expect, test } from 'vitest';
import { fetchAllRows } from './fetchAllRows';

type Row = { id: string };

/** n 番目の行。id は n の順に並ぶ UUID */
function row(n: number): Row {
  return { id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}` };
}

/** 1回に最大 maxRows 件しか返さないサーバー。count は Supabase と同じく、条件に合う残りの件数 */
function createServer(total: number, maxRows: number) {
  const server = {
    rows: Array.from({ length: total }, (_, i) => row(i)),
    fetchPage: async (afterId: string, limit: number) => {
      const matched = server.rows.filter((r) => r.id > afterId);
      return {
        data: matched.slice(0, Math.min(limit, maxRows)),
        error: null,
        count: matched.length,
      };
    },
  };
  return server;
}

/** 1ページ目を返した直後に、ほかの端末からの変更が起きるようにする */
function changeAfterFirstPage(server: ReturnType<typeof createServer>, change: () => void) {
  let isFirst = true;
  return async (afterId: string, limit: number) => {
    const page = await server.fetchPage(afterId, limit);
    if (isFirst) change();
    isFirst = false;
    return page;
  };
}

describe('fetchAllRows', () => {
  test('1回の取得上限を超える件数でも、順番どおりに全件を返す', async () => {
    const { rows, fetchPage } = createServer(2500, 1000);

    const { data } = await fetchAllRows(fetchPage);

    expect(data).toEqual(rows);
  });

  test('サーバーの取得上限が要求した件数より小さくても、全件を返す', async () => {
    const { rows, fetchPage } = createServer(1200, 500);

    const { data } = await fetchAllRows(fetchPage);

    expect(data).toEqual(rows);
  });

  test('途中の取得に失敗したら、取得できた分だけを全件として返さず、エラーを返す', async () => {
    const { fetchPage } = createServer(1500, 1000);
    const error = { message: '取得に失敗' };
    let requests = 0;

    const result = await fetchAllRows((afterId, limit) => {
      requests += 1;
      return requests === 1
        ? fetchPage(afterId, limit)
        : Promise.resolve({ data: null, error, count: null });
    });

    expect(result).toEqual({ data: null, error });
  });

  test('件数より先に行が尽きたら、そこで取得を終える', async () => {
    let requests = 0;

    const { data } = await fetchAllRows(async () => {
      requests += 1;
      if (requests > 5) throw new Error('取得が終わらない');
      return { data: requests === 1 ? [row(0)] : [], error: null, count: 2 };
    });

    expect(data).toEqual([row(0)]);
  });

  test('取得の途中で残りの行がすべて削除されても、エラーにならない', async () => {
    const server = createServer(1001, 1000);
    const received = server.rows.slice(0, 1000);

    const result = await fetchAllRows(
      changeAfterFirstPage(server, () => {
        server.rows = server.rows.slice(2, 1000);
      }),
    );

    expect(result).toEqual({ data: received, error: null });
  });

  test('取得の途中で取得済みの行が削除されても、残りの行が抜けない', async () => {
    const server = createServer(1500, 1000);
    const all = server.rows;

    const { data } = await fetchAllRows(
      changeAfterFirstPage(server, () => {
        server.rows = server.rows.slice(1);
      }),
    );

    expect(data).toEqual(all);
  });

  test('取得の途中で取得済みの範囲に行が追加されても、同じ行が重複しない', async () => {
    const server = createServer(1500, 1000);
    const all = server.rows;

    const { data } = await fetchAllRows(
      changeAfterFirstPage(server, () => {
        server.rows = [{ id: '00000000-0000-4000-0000-000000000000' }, ...server.rows];
      }),
    );

    expect(data).toEqual(all);
  });
});
