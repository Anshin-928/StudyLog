// src/lib/compressAvatar.ts

// 表示は最大96pxなので、3倍密度の画面でもぼやけない大きさにする
const AVATAR_SIZE = 288;
const JPEG_QUALITY = 0.85;

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * プロフィール画像をアップロード前に縮小する
 * - アバターは中央を丸く切り抜いて表示するので、中央の正方形だけを残す（小さな画像は拡大しない）
 * - 形式は JPEG に揃える（Safari は canvas から WebP を書き出せず、PNG は写真だと大きくなるため）。
 *   透明な部分は白になる
 */
export async function compressAvatar(file: File): Promise<File> {
  const image = await loadImage(file);
  const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
  const size = Math.min(cropSize, AVATAR_SIZE);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('画像を変換できませんでした');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    image,
    (image.naturalWidth - cropSize) / 2,
    (image.naturalHeight - cropSize) / 2,
    cropSize,
    cropSize,
    0,
    0,
    size,
    size,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  );
  if (!blob) throw new Error('画像を変換できませんでした');
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
}
