export interface SawitImageResizeResult {
  dataUrl: string;
  width: number;
  height: number;
  scalePercent: number;
  compressed: boolean;
}

/**
 * Manages original image sources in memory (never persisted in HTML)
 * and resamples/compresses images via HTML5 Canvas when resized down.
 */
export class SawitImageManager {
  private readonly originalCache = new Map<string, { src: string; width: number; height: number }>();
  private idCounter = 0;

  registerOriginal(img: HTMLImageElement, src: string, width: number, height: number): string {
    const existingId = img.getAttribute('data-sawit-img-id');
    if (existingId && this.originalCache.has(existingId)) {
      return existingId;
    }
    const id = `sawit-img-${++this.idCounter}`;
    img.setAttribute('data-sawit-img-id', id);
    this.originalCache.set(id, { src, width, height });
    return id;
  }

  getOriginal(img: HTMLImageElement): { src: string; width: number; height: number } | null {
    const id = img.getAttribute('data-sawit-img-id');
    if (id && this.originalCache.has(id)) {
      return this.originalCache.get(id)!;
    }
    if (img.src && img.naturalWidth > 0) {
      const registeredId = this.registerOriginal(img, img.src, img.naturalWidth, img.naturalHeight);
      return this.originalCache.get(registeredId)!;
    }
    return null;
  }

  clearCache(): void {
    this.originalCache.clear();
  }

  /**
   * Reads a File/Blob as DataURL and optionally constrains maxWidth on initial insert.
   */
  async readFileAsImage(
    file: Blob,
    options: { maxWidth?: number; quality?: number; mimeType?: string } = {}
  ): Promise<{ dataUrl: string; width: number; height: number }> {
    const rawDataUrl = await this.blobToDataUrl(file);
    const loaded = await this.loadImage(rawDataUrl);
    const maxWidth = options.maxWidth ?? 1600;

    if (loaded.naturalWidth <= maxWidth) {
      return {
        dataUrl: rawDataUrl,
        width: loaded.naturalWidth,
        height: loaded.naturalHeight,
      };
    }

    const ratio = maxWidth / loaded.naturalWidth;
    const targetW = Math.round(loaded.naturalWidth * ratio);
    const targetH = Math.round(loaded.naturalHeight * ratio);
    const mime = options.mimeType ?? (file.type === 'image/png' ? 'image/png' : 'image/jpeg');
    const compressed = this.drawToDataUrl(loaded, targetW, targetH, mime, options.quality ?? 0.85);
    return { dataUrl: compressed, width: targetW, height: targetH };
  }

  /**
   * Resamples an image to targetWidth x targetHeight using its original cached source.
   * Falls back to non-compressed result if cross-origin canvas is tainted.
   */
  async compressToSize(
    img: HTMLImageElement,
    targetWidth: number,
    targetHeight: number,
    quality = 0.85
  ): Promise<SawitImageResizeResult> {
    const orig = this.getOriginal(img);
    const sourceSrc = orig?.src ?? img.src;
    const baseWidth = orig?.width || img.naturalWidth || targetWidth;
    const scalePercent = Math.max(1, Math.round((targetWidth / baseWidth) * 100));

    // Only resample via canvas when shrinking or restoring from cached original <= 100%
    try {
      const loaded = await this.loadImage(sourceSrc);
      const isPng = sourceSrc.startsWith('data:image/png');
      // Use webp/jpeg for shrinking non-PNG or when PNG is scaled down significantly to save bytes
      const outputMime = isPng && scalePercent >= 95 ? 'image/png' : isPng ? 'image/webp' : 'image/jpeg';
      const dataUrl = this.drawToDataUrl(loaded, targetWidth, targetHeight, outputMime, quality);
      return {
        dataUrl,
        width: targetWidth,
        height: targetHeight,
        scalePercent,
        compressed: true,
      };
    } catch {
      // Cross-origin image without CORS headers: fallback to attribute resize only
      return {
        dataUrl: img.src,
        width: targetWidth,
        height: targetHeight,
        scalePercent,
        compressed: false,
      };
    }
  }

  private drawToDataUrl(
    img: HTMLImageElement,
    width: number,
    height: number,
    mimeType: string,
    quality: number
  ): string {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(mimeType, quality);
  }

  private blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  private loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      if (!src.startsWith('data:') && !src.startsWith('blob:')) {
        image.crossOrigin = 'anonymous';
      }
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = src;
    });
  }
}
