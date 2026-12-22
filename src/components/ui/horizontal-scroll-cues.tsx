'use client';

import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

type Props = Readonly<{
  children: ReactNode;
  className: string;
  ariaLabel: string;
  role?: 'tablist';
  surfaceClassName?: string;
}>;

export function HorizontalScrollCues({
  children,
  className,
  ariaLabel,
  role,
  surfaceClassName = 'bg-background',
}: Props): React.JSX.Element {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const updateCues = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    setCanScrollLeft(element.scrollLeft > 2);
    setCanScrollRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const observer = new ResizeObserver(updateCues);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    updateCues();
    return () => observer.disconnect();
  }, [children, updateCues]);

  return (
    <div className={`relative min-w-0 max-w-full overflow-hidden rounded-xl ${surfaceClassName}`}>
      <div
        ref={scrollRef}
        onScroll={updateCues}
        role={role}
        aria-label={ariaLabel}
        className={`${className} ${canScrollLeft ? 'scroll-cue-left' : ''} ${canScrollRight ? 'scroll-cue-right' : ''}`}
      >
        {children}
      </div>
      {canScrollLeft ? (
        <button
          type="button"
          aria-label={`Scroll ${ariaLabel.toLowerCase()} left`}
          onClick={() => scrollRef.current?.scrollBy({ left: -180, behavior: 'smooth' })}
          className="absolute inset-y-0 left-0 z-10 flex w-9 items-center justify-start pl-1 text-brand/70 sm:hidden"
        >
          <IconChevronLeft className="size-5" stroke={2} />
        </button>
      ) : null}
      {canScrollRight ? (
        <button
          type="button"
          aria-label={`Scroll ${ariaLabel.toLowerCase()} right`}
          onClick={() => scrollRef.current?.scrollBy({ left: 180, behavior: 'smooth' })}
          className="absolute inset-y-0 right-0 z-10 flex w-9 items-center justify-end pr-1 text-brand/70 sm:hidden"
        >
          <IconChevronRight className="size-5" stroke={2} />
        </button>
      ) : null}
    </div>
  );
}
