"use client";

// The site's menu (since 2026-12-03, on every width): the top bar's menu icon opens every place as
// a sheet from the left, on shadcn's Sheet (Base UI dialog: focus moves in, Escape closes, focus
// returns to Menu).
import { useState, type ReactElement, type ReactNode } from "react";

import { MenuList } from "@/components/shell/side-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Place } from "@/lib/nav";

export function PhoneMenu({ current, profile, trigger }: { current?: Place; profile: ReactNode; /** The top bar's menu icon. */ trigger: ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={trigger}
      />
      <SheetContent side="left" className="w-[min(340px,86vw)] gap-0 overflow-y-auto border-r border-rule bg-background px-3 pt-6 pb-6 shadow-none">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        {/* a press on any place closes the sheet as the page changes */}
        <div className="flex flex-1 flex-col justify-between gap-8" onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}>
          <nav aria-label="Menu">
            <MenuList current={current} />
          </nav>
          <div className="flex flex-col gap-4">{profile}</div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
