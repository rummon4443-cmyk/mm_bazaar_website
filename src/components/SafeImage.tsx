import { useEffect, useState } from 'react';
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

// Use the canonical public image URL directly. Third-party proxying added
// another network hop and made the hero image slower; keep AI/API URLs intact.
export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  loading = 'lazy',
  fetchPriority,
  onError,
}: SafeImageProps) {
  const cleanSrc = normalizeImageUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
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
      src={cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      onError={() => {
        setFailed(true);
        onError?.();
      }}
      className={className}
    />
  );
}
