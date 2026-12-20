/** Ekranda ən böyük göstərilən ölçüyə kifayət edir (telefonda 3x sıxlıq daxil). */
const MAX_SIDE = 1500;

/**
 * Posteri yükləməzdən əvvəl yüngülləşdirir: 2 MB-lıq PNG təxminən 150–250 KB olur.
 * Brauzer WEBP yaza bilmirsə JPEG istifadə olunur; alınmasa və ya böyük çıxsa orijinal qalır.
 */
export async function compressPoster(file: File, maxSide = MAX_SIDE): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);

    const context = canvas.getContext('2d');
    if (!context) return file;
    context.imageSmoothingQuality = 'high';
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const encode = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

    let blob = await encode('image/webp', 0.88);
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg', 0.88);
    if (!blob || blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, '') || 'poster';
    return new File([blob], `${name}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, { type: blob.type });
  } catch {
    return file;
  }
}
