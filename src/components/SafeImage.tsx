import { useState } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  showFallbackLabel?: boolean;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  imageWidth?: number;
  onError?: () => void;
}

function normalizeImageUrl(raw?: string | null): string {
  if (!raw) return '';
  let trimmed = raw.trim().replace(/^["']|["']$/g, '');
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) trimmed = `https:${trimmed}`;
  return trimmed;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  showFallbackLabel = true,
  loading = 'lazy',
  fetchPriority,
  imageWidth,
  onError,
}: SafeImageProps) {
  const cleanSrc = normalizeImageUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [failedAvifSrc, setFailedAvifSrc] = useState<string | null>(null);
  const failed = failedSrc === cleanSrc;

  if (!cleanSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F3EBDD] text-[#725746] border border-[#E6DCCB] px-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-7 h-7 stroke-[1.5] mb-2 opacity-70" />
        {showFallbackLabel && (
          <span className="text-xs font-medium line-clamp-2 max-w-[16ch]">
            {fallbackLabel || alt}
          </span>
        )}
      </div>
    );
  }

  // Catalog images are stored as WebP. Prefer the matching AVIF object in
  // browsers that support AVIF; the img element remains the universal WebP fallback.
  const avifSrc = cleanSrc.startsWith('https://xayxwilczioscmldqxxj.supabase.co/storage/v1/object/public/product-images/')
    && cleanSrc.toLowerCase().endsWith('.webp')
    ? cleanSrc.slice(0, -5) + '.avif'
    : '';

  return (
    <picture>
      {avifSrc && failedAvifSrc !== cleanSrc && <source srcSet={avifSrc} type="image/avif" />}
      <img
        src={cleanSrc}
        alt={alt}
        width={imageWidth}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        onError={(event) => {
          if (avifSrc && event.currentTarget.currentSrc === avifSrc && failedAvifSrc !== cleanSrc) {
            setFailedAvifSrc(cleanSrc);
            return;
          }
          setFailedSrc(cleanSrc);
          onError?.();
        }}
        className={className}
      />
    </picture>
  );
}
