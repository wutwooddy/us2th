export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Resizes an image file in the browser using HTML5 Canvas to maxWidth (default 1000px)
 * and encodes as image/webp (default quality 0.75) to keep Supabase Storage lightweight.
 */
export async function compressImageToWebP(
  file: File,
  options: { maxWidth?: number; quality?: number } = {}
): Promise<CompressedImageResult> {
  const maxWidth = options.maxWidth ?? 1000;
  const quality = options.quality ?? 0.75;
  const originalBytes = file.size;

  // Skip animated GIFs to preserve animation, or non-browser environments
  if (typeof window === 'undefined' || file.type === 'image/gif') {
    return {
      file,
      originalBytes,
      compressedBytes: file.size,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      el.src = objectUrl;
    });

    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;

    if (!naturalWidth || !naturalHeight) {
      return {
        file,
        originalBytes,
        compressedBytes: file.size,
        width: 0,
        height: 0,
        wasCompressed: false,
      };
    }

    const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
    const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        file,
        originalBytes,
        compressedBytes: file.size,
        width: naturalWidth,
        height: naturalHeight,
        wasCompressed: false,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/webp', quality);
    });

    if (!blob || blob.size === 0) {
      return {
        file,
        originalBytes,
        compressedBytes: file.size,
        width: targetWidth,
        height: targetHeight,
        wasCompressed: false,
      };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    const webpFile = new File([blob], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });

    return {
      file: webpFile,
      originalBytes,
      compressedBytes: webpFile.size,
      width: targetWidth,
      height: targetHeight,
      wasCompressed: true,
    };
  } catch {
    return {
      file,
      originalBytes,
      compressedBytes: file.size,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
