// The banner every sample-data preview carries, so invented values can never pass for real ones.
export function SampleBanner() {
  return (
    <div
      role="note"
      aria-label="Sample data notice"
      className="sticky top-0 z-20 border-b-2 border-red-ink bg-red-soft"
    >
      <p className="mx-auto max-w-[1600px] px-4 py-2 text-[0.8125rem] leading-[1.125rem] text-ink sm:px-6 lg:px-10">
        <strong className="mr-2 text-[0.8125rem] font-bold text-red-ink">
          Sample data
        </strong>
        Every event and figure on this page is invented to show the design. None of it is real.
      </p>
    </div>
  );
}
