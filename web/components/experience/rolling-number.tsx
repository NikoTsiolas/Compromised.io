// A real count whose digits roll like an odometer when it changes, the ones first and each column
// to the left a little later, so a carry reads as a carry. After the Bencho "Rolling counter"
// block (rolling-counter, MIT licence, Copyright (c) Bencho): kept its idea of a strip of 0-9 per
// column behind a window and the column-by-column stagger; dropped the buttons, dragging and the
// spring (a CSS transition does the rolling); no motion under reduced motion. The number is
// always also in the text for screen readers.
import { cn } from "@/lib/utils";

export function RollingNumber({ value, className }: { value: number; className?: string }) {
  const digits = Math.max(0, Math.round(value)).toLocaleString("en-GB").split("");
  const total = digits.filter((d) => /\d/.test(d)).length;
  // each digit's column, counted from the ones
  const places = digits.map((_, i) => total - 1 - digits.slice(0, i).filter((d) => /\d/.test(d)).length);
  return (
    <span className={cn("roll", className)} data-slot="rolling-number">
      <span className="sr-only">{digits.join("")}</span>
      <span aria-hidden className="roll-window">
        {digits.map((d, i) => {
          if (!/\d/.test(d)) return <span key={`s${i}`}>{d}</span>;
          const place = places[i];
          return (
            <span key={`p${place}`} className="roll-col">
              <span className="roll-strip" style={{ translate: `0 ${-Number(d)}em`, transitionDelay: `${place * 45}ms` }}>
                {"0123456789".split("").map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
