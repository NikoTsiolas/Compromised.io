// A page that explains a place before it can be used (#23): My services and the profile, while
// accounts are being built (#24, on another branch). A title, a few plain sentences, and the one
// thing a reader can do today. No form, no sign-in: this is where accounts will plug in.
import type { ReactNode } from "react";

export function CalmPage({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex max-w-[60ch] flex-col pt-4 sm:pt-10">
      <h1 className="text-[1.875rem] leading-[2.25rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
        {title}
      </h1>
      <div className="mt-4 flex flex-col gap-3 text-[1.0625rem] leading-[1.6875rem] text-ink-2">{children}</div>
      {action && <div className="mt-8 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}
