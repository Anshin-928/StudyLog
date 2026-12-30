// 操作の結果を知らせる通知（toast）。通知はすべて「通知」という名前の領域に、1件ずつ項目として表示される（src/app/AppToaster.tsx）
// MUI のダイアログが開いている間は、画面の本体ごと aria-hidden になるため、この方法では通知を取得できない。
// ダイアログを開いたまま出る通知を確かめるときは、そのことを踏まえて書く
import type { Page } from '@playwright/test';

export function notification(page: Page) {
  return page.getByRole('region', { name: '通知' }).getByRole('listitem');
}
