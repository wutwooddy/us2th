'use client';

import React, { useEffect, useRef, useState } from 'react';

export const US2TH_PLACEHOLDER_SRC = '/images/us2th-placeholder.svg';

function normalizeImageUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackSrc?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  decoding?: 'sync' | 'async' | 'auto';
  draggable?: boolean;
  onContextMenu?: React.MouseEventHandler<HTMLImageElement>;
  onBroken?: () => void;
}

export default function SafeImage({
  src,
  alt,
  className = '',
  fallbackSrc = US2TH_PLACEHOLDER_SRC,
  loading,
  fetchPriority,
  decoding = 'async',
  draggable,
  onContextMenu,
  onBroken,
}: SafeImageProps) {
  const validSrc = normalizeImageUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const isFallback = !validSrc || failedSrc === validSrc;
  const currentSrc = isFallback ? fallbackSrc : validSrc;

  // Catch images that already errored before React hydration attached onError
  useEffect(() => {
    const img = imgRef.current;
    if (
      img &&
      validSrc &&
      failedSrc !== validSrc &&
      img.complete &&
      img.naturalWidth === 0
    ) {
      setFailedSrc(validSrc);
      onBroken?.();
    }
  }, [validSrc, failedSrc, onBroken]);

  const handleError = () => {
    if (validSrc && failedSrc !== validSrc) {
      setFailedSrc(validSrc);
      onBroken?.();
    }
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={currentSrc}
      alt={alt}
      className={className}
      loading={fetchPriority === 'high' ? undefined : loading}
      fetchPriority={fetchPriority && fetchPriority !== 'auto' ? fetchPriority : undefined}
      decoding={decoding}
      draggable={draggable}
      onContextMenu={onContextMenu}
      onError={handleError}
    />
  );
}
