import { useEffect, useMemo, useState } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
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

function buildOptimizedImageUrl(src: string, width: number): string {
  try {
    const url = new URL(src);
    if (!url.pathname.includes('/storage/v1/object/public/')) return src;
    url.pathname = url.pathname.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/');
    url.searchParams.set('width', String(width));
    url.searchParams.set('quality', '72');
    url.searchParams.set('format', 'webp');
    url.searchParams.set('resize', 'contain');
    return url.toString();
  } catch {
    return src;
  }
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  loading = 'lazy',
  fetchPriority,
  imageWidth = 640,
  onError,
}: SafeImageProps) {
  const cleanSrc = normalizeImageUrl(src);
  const optimizedSrc = useMemo(
    () => cleanSrc ? buildOptimizedImageUrl(cleanSrc, imageWidth) : '',
    [cleanSrc, imageWidth]
  );
  const canOptimize = Boolean(cleanSrc && optimizedSrc !== cleanSrc);
  const [useOriginal, setUseOriginal] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setUseOriginal(false);
    setFailed(false);
  }, [cleanSrc]);

  if (!cleanSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EEF3EF] to-[#E1EBE4] dark:from-[#122921] dark:to-[#0C1D17] text-[#5B7266] dark:text-[#8FB2A1] px-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-7 h-7 stroke-[1.5] mb-2 opacity-70" />
        <span className="text-xs font-medium line-clamp-2 max-w-[16ch]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={canOptimize && !useOriginal ? optimizedSrc : cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      onError={() => {
        if (canOptimize && !useOriginal) {
          setUseOriginal(true);
          return;
        }
        setFailed(true);
        onError?.();
      }}
      className={className}
    />
  );
}
