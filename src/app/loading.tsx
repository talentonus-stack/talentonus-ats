export default function Loading() {
  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="flex flex-col gap-2 pb-4 border-b border-[#0D0D0D]/10">
        <div className="h-8 w-56 rounded-lg bg-[#0D0D0D]/10" />
        <div className="h-4 w-80 rounded-md bg-[#0D0D0D]/5" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl bg-[#FFFFFF] border border-[#0D0D0D]/10 p-5 shadow-sm space-y-3"
          >
            <div className="h-4 w-24 rounded bg-[#0D0D0D]/10" />
            <div className="h-7 w-16 rounded bg-[#D91035]/15" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-[#FFFFFF] border border-[#0D0D0D]/10 p-6 shadow-sm space-y-4">
        <div className="h-5 w-40 rounded bg-[#0D0D0D]/10" />
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
        ))}
      </div>
    </div>
  )
}
