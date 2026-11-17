import { cn } from '@portfolio/ui';
import { useState } from 'react';

/**
 * An image that loads only when needed, reserves its space (no jumping layout) and fades in. `alt` is required:
 * pass an empty string only for purely decorative pictures.
 */
export function LazyImage({
  src,
  alt,
  width,
  height,
  className,
  priority = false,
}: {
  src: string;
  alt: string;
  width?: number | null;
  height?: number | null;
  className?: string;
  /** True for the first picture on screen: load it right away. */
  priority?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div
      className={cn('overflow-hidden bg-surface', className)}
      style={width && height ? { aspectRatio: `${width} / ${height}` } : undefined}
    >
      <img
        src={src}
        alt={alt}
        {...(width ? { width } : {})}
        {...(height ? { height } : {})}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => {
          setLoaded(true);
        }}
        className={cn(
          'size-full object-cover transition-opacity duration-500',
          loaded ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
}
