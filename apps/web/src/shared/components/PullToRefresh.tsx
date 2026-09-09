import { type ReactNode, type TouchEvent, useRef, useState } from 'react';

type PullToRefreshProps = {
  children: ReactNode;
  className?: string;
  onRefresh: () => Promise<void> | void;
};

const triggerDistance = 72;
const maxDistance = 96;

export const PullToRefresh = ({ children, className = '', onRefresh }: PullToRefreshProps) => {
  const touchStartY = useRef<number | undefined>(undefined);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = async () => {
    if (isRefreshing) {
      return;
    }

    setIsRefreshing(true);

    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
      setPullDistance(0);
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (window.scrollY <= 0 && !isRefreshing) {
      const firstTouch = event.touches[0];

      if (firstTouch) {
        touchStartY.current = firstTouch.clientY;
      }
    }
  };

  const handleTouchMove = (event: TouchEvent<HTMLElement>) => {
    if (touchStartY.current === undefined || window.scrollY > 0 || isRefreshing) {
      return;
    }

    const currentY = event.touches[0]?.clientY ?? touchStartY.current;
    const distance = Math.max(currentY - touchStartY.current, 0);

    if (distance > 8) {
      setPullDistance(Math.min(distance * 0.55, maxDistance));
    }
  };

  const handleTouchEnd = () => {
    touchStartY.current = undefined;

    if (pullDistance >= triggerDistance) {
      void refresh();
      return;
    }

    setPullDistance(0);
  };

  const showIndicator = isRefreshing || pullDistance > 0;

  return (
    <section
      className={`relative ${className}`}
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchMove}
      onTouchStart={handleTouchStart}
    >
      <div
        aria-live="polite"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-12 items-center justify-center overflow-hidden text-xs font-semibold text-teal-700 transition-all"
        style={{
          opacity: showIndicator ? 1 : 0,
          transform: `translateY(${showIndicator ? pullDistance : 0}px)`,
          visibility: showIndicator ? 'visible' : 'hidden',
        }}
      >
        <span className="inline-flex items-center rounded-full border border-teal-100 bg-white px-3 py-1 shadow-sm">
          {isRefreshing ? 'Refreshing' : pullDistance >= triggerDistance ? 'Release to refresh' : 'Pull to refresh'}
        </span>
      </div>
      <div
        className={`transition-transform ${isRefreshing || pullDistance > 0 ? 'will-change-transform' : ''}`}
        style={isRefreshing || pullDistance > 0 ? { transform: `translateY(${isRefreshing ? 12 : pullDistance * 0.35}px)` } : undefined}
      >
        {children}
      </div>
    </section>
  );
};
