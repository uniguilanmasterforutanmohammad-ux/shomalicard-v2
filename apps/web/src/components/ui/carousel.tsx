"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn, fa } from "@/lib/utils";

export interface CarouselProps {
  children: React.ReactNode[];
  slideWidth?: number;
  showDots?: boolean;
  className?: string;
  ariaLabel?: string;
}

const SLIDE_WIDTH_CLASSES: Array<{ match: number; className: string }> = [
  { match: 1 / 4, className: "w-1/4" },
  { match: 1 / 3, className: "w-1/3" },
  { match: 1 / 2, className: "w-1/2" },
  { match: 2 / 3, className: "w-2/3" },
  { match: 1, className: "w-full" },
];

function slideWidthClass(width: number): string {
  const found = SLIDE_WIDTH_CLASSES.find(
    (entry) => Math.abs(entry.match - width) < 0.01,
  );
  return found?.className ?? "w-full";
}

export function Carousel({
  children,
  slideWidth = 1,
  showDots = true,
  className,
  ariaLabel = "اسلایدر",
}: CarouselProps) {
  const track = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState(0);
  const count = React.Children.count(children);
  const widthClass = slideWidthClass(slideWidth);

  const step = () =>
    track.current ? track.current.clientWidth * slideWidth : 0;

  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const scrollStep = step();
    if (scrollStep <= 0) return;
    setIndex(
      Math.min(count - 1, Math.round(Math.abs(el.scrollLeft) / scrollStep)),
    );
  };

  const go = (target: number) => {
    const el = track.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(count - 1, target));
    el.scrollTo({ left: -clamped * step(), behavior: "smooth" });
  };

  const nav =
    "absolute top-1/2 z-10 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-background/80 text-foreground shadow backdrop-blur transition-opacity hover:bg-accent disabled:opacity-30";

  if (count === 0) {
    return null;
  }

  return (
    <div
      className={cn("relative", className)}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
    >
      <div
        ref={track}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {React.Children.map(children, (child, i) => (
          <div
            key={i}
            className={cn("shrink-0 snap-start px-1.5", widthClass)}
            role="group"
            aria-roledescription="slide"
            aria-label={`${fa(i + 1)} از ${fa(count)}`}
          >
            {child}
          </div>
        ))}
      </div>
      <button
        type="button"
        aria-label="قبلی"
        onClick={() => go(index - 1)}
        disabled={index === 0}
        className={cn(nav, "start-2")}
      >
        <ChevronRight className="size-4" />
      </button>
      <button
        type="button"
        aria-label="بعدی"
        onClick={() => go(index + 1)}
        disabled={index >= count - 1}
        className={cn(nav, "end-2")}
      >
        <ChevronLeft className="size-4" />
      </button>
      {showDots ? (
        <div className="mt-3 flex justify-center gap-1.5">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`اسلاید ${fa(i + 1)}`}
              aria-current={i === index}
              onClick={() => go(i)}
              className={cn(
                "h-1.5 cursor-pointer rounded-full transition-all",
                i === index
                  ? "w-5 bg-foreground"
                  : "w-1.5 bg-foreground/30 hover:bg-foreground/50",
              )}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
