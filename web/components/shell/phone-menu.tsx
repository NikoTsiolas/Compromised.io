"use client";

// The whole menu on a phone (#23): the bottom bar's last item opens the left menu's list as a
// sheet from the left, on shadcn's Sheet (Base UI dialog: focus moves in, Escape closes, focus
// returns to Menu).
import { Menu } from "lucide-react";
import { useState, type ReactElement, type ReactNode } from "react";

import { ThemeSwitch } from "@/components/bencho-pro/theme-switch";
import { MenuList } from "@/components/shell/side-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Place } from "@/lib/nav";

export function PhoneMenu({ current, profile, trigger }: { current?: Place; profile: ReactNode; /** A button of the caller's own (Home's menu icon); the bottom bar's tab otherwise. */ trigger?: ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          trigger ?? <button type="button" className="tbb-tab" aria-label="Menu">
            <Menu className="tbb-icon" size={18} strokeWidth={2} aria-hidden />
            <span className="tbb-name" aria-hidden="true">
              <span>Menu</span>
            </span>
          </button>
        }
      />
      <SheetContent side="left" className="w-[min(320px,86vw)] gap-0 shadow-none overflow-y-auto bg-shell px-3 pt-6 pb-6">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        {/* a press on any place closes the sheet as the page changes */}
        <div className="flex flex-1 flex-col justify-between gap-8" onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}>
          <MenuList current={current} />
          <div className="flex flex-col gap-4">
            <div className="px-3">
              <ThemeSwitch />
            </div>
            {profile}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
