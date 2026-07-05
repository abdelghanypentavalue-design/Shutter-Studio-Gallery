import { memo, useCallback, useRef, useEffect } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Media } from '@shutter-studio/shared';
import { resolveMediaUrl } from '@/lib/mediaUrl';

interface VirtualGalleryGridProps {
  items: Media[];
  onSelect: (item: Media) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  columns?: number;
}

export const VirtualGalleryGrid = memo(function VirtualGalleryGrid({
  items,
  onSelect,
  onLoadMore,
  hasMore,
  columns = 4,
}: VirtualGalleryGridProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const loadingMoreRef = useRef(false);
  const rowCount = Math.ceil(items.length / columns);

  const rowVirtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 260,
    overscan: 2,
  });

  const lastRowIndex = rowVirtualizer.getVirtualItems().at(-1)?.index;

  useEffect(() => {
    if (
      lastRowIndex !== undefined &&
      lastRowIndex >= rowCount - 2 &&
      hasMore &&
      onLoadMore &&
      !loadingMoreRef.current
    ) {
      loadingMoreRef.current = true;
      onLoadMore();
      loadingMoreRef.current = false;
    }
  }, [lastRowIndex, rowCount, hasMore, onLoadMore]);

  return (
    <div ref={parentRef} className="h-[70vh] overflow-auto gpu-accelerated contain-strict">
      <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative', width: '100%' }}>
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const startIndex = virtualRow.index * columns;
          const rowItems = items.slice(startIndex, startIndex + columns);

          return (
            <div
              key={virtualRow.key}
              className="grid gap-3 px-1"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: `${virtualRow.size}px`,
                transform: `translateY(${virtualRow.start}px)`,
                gridTemplateColumns: `repeat(${columns}, 1fr)`,
              }}
            >
              {rowItems.map((item) => (
                <GalleryItem key={item.id} item={item} onSelect={onSelect} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
});

const GalleryItem = memo(function GalleryItem({
  item,
  onSelect,
}: {
  item: Media;
  onSelect: (item: Media) => void;
}) {
  const handleClick = useCallback(() => onSelect(item), [item, onSelect]);

  return (
    <button
      type="button"
      className="relative aspect-square rounded-xl overflow-hidden bg-white/5 group gpu-accelerated"
      onClick={handleClick}
    >
      {item.type === 'video' ? (
        <div className="w-full h-full flex items-center justify-center bg-neon-900/30">
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
            <div className="w-0 h-0 border-l-[12px] border-l-white border-y-[8px] border-y-transparent ml-1" />
          </div>
        </div>
      ) : (
        <img
          src={resolveMediaUrl(item.thumbnail_url || item.url)}
          alt={item.filename}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
    </button>
  );
});
