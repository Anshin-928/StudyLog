// プロフィールの編集画面からプロフィール画像を変更する
import type { Page } from '@playwright/test';
import { test, expect } from '../../helpers/fixtures';

// 1200x800 の、色がなめらかに変わる PNG を作る。左半分は透明にする
// （画素ごとにばらばらな色にすると、PNG の書き出しに数秒かかりテストが不安定になる）
async function createLargePng(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(1200, 800);
    for (let i = 0; i < image.data.length; i += 4) {
      const x = (i / 4) % 1200;
      const y = Math.floor(i / 4 / 1200);
      image.data[i] = (x * 255) / 1200;
      image.data[i + 1] = (y * 255) / 800;
      image.data[i + 2] = (x + y) % 256;
      image.data[i + 3] = x < 600 ? 0 : 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  });
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

// 256x256 の、白地に黒い四角が並ぶ PNG を作る。PNG では小さいが、JPEG にすると元より大きくなる
async function createSmallPatternPng(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#000';
    for (let x = 0; x < 256; x += 16) {
      for (let y = 0; y < 256; y += 16) {
        if (((x + y) / 16) % 2 === 1) ctx.fillRect(x + 3, y + 3, 10, 10);
      }
    }
    return canvas.toDataURL('image/png');
  });
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

// 同じ大きさの2つの画像を画素ごとに比べ、色のずれの最大値（0〜255）を返す
async function maxColorDifference(page: Page, url: string, original: Buffer): Promise<number> {
  return page.evaluate(
    async ([savedUrl, originalUrl]) => {
      const pixels = async (src: string) => {
        const bitmap = await createImageBitmap(await (await fetch(src)).blob());
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(bitmap, 0, 0);
        return ctx.getImageData(0, 0, 256, 256).data;
      };
      const [saved, expected] = await Promise.all([pixels(savedUrl), pixels(originalUrl)]);
      return saved.reduce((max, value, i) => Math.max(max, Math.abs(value - expected[i])), 0);
    },
    [url, `data:image/png;base64,${original.toString('base64')}`],
  );
}

// 編集画面で画像を選んで保存する
async function changeAvatar(page: Page, png: Buffer): Promise<void> {
  await page.goto('/profile/edit');
  const fileChooser = page.waitForEvent('filechooser');
  // 画像を選ぶ部分にはラベルがなく、ユーザーから見える情報では取れない。MUI がアイコンに付ける test id を使う
  await page.getByTestId('PhotoCameraRoundedIcon').click();
  await (await fileChooser).setFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('未保存')).toBeVisible();
  await page.getByRole('button', { name: '保存' }).click();
  await expect(page).toHaveURL(/\/profile$/);
}

// 保存された画像をブラウザで読み込み、大きさと、左上（元は透明だった部分）・右端の色を調べる
async function inspectImage(page: Page, url: string) {
  return page.evaluate(async (imageUrl) => {
    const blob = await (await fetch(imageUrl)).blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    return {
      width: bitmap.width,
      height: bitmap.height,
      topLeft: Array.from(ctx.getImageData(2, 2, 1, 1).data),
      right: Array.from(ctx.getImageData(bitmap.width - 3, 2, 1, 1).data),
    };
  }, url);
}

test.describe('プロフィール画像の変更', () => {
  test('横長の大きな画像を選ぶと、中央を正方形に切り抜き、288pxに縮小して保存される', async ({
    loggedInPage: page,
    avatars,
  }) => {
    const png = await createLargePng(page);
    await changeAvatar(page, png);

    const image = await inspectImage(page, await avatars.savedUrl());

    // 表示（最大96px）の3倍。短辺に合わせるので、高解像度の画面でもぼやけない
    expect(image).toMatchObject({ width: 288, height: 288 });
    // 元の画像の赤は左端0から右端255まで増える。中央の正方形の右端（x=1000）なら約212になる
    expect(Math.abs(image.right[0] - 212)).toBeLessThan(10);
  });

  test('透明な部分がある画像は、透明な部分を白にして保存される', async ({
    loggedInPage: page,
    avatars,
  }) => {
    const png = await createLargePng(page);
    await changeAvatar(page, png);

    const image = await inspectImage(page, await avatars.savedUrl());

    // JPEG は透明を扱えず、そのままでは黒くなる。圧縮による色のわずかなずれは許す
    const [r, g, b, a] = image.topLeft;
    expect(Math.min(r, g, b)).toBeGreaterThan(245);
    expect(a).toBe(255);
  });

  test('JPEG にすると元より大きくなる小さな画像でも、画質を落とさずに保存される', async ({
    loggedInPage: page,
    avatars,
  }) => {
    const png = await createSmallPatternPng(page);
    await changeAvatar(page, png);

    // JPEG の圧縮によるわずかなずれは許す
    expect(await maxColorDifference(page, await avatars.savedUrl(), png)).toBeLessThan(25);
  });
});
