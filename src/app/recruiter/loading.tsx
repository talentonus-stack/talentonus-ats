export default function RecruiterLoading() {
  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-pulse" aria-busy="true" aria-label="Loading recruiter portal">
      <div className="flex flex-col gap-2 pb-4 border-b border-[#0D0D0D]/10">
        <div className="h-8 w-52 rounded-lg bg-[#0D0D0D]/10" />
        <div className="h-4 w-72 rounded-md bg-[#0D0D0D]/5" />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl bg-[#FFFFFF] border border-[#0D0D0D]/10 p-5 shadow-sm space-y-3"
          >
            <div className="h-8 w-8 rounded-xl bg-[#F5F5F5]" />
            <div className="h-6 w-14 rounded bg-[#D91035]/15" />
            <div className="h-3 w-20 rounded bg-[#0D0D0D]/10" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-[#FFFFFF] border border-[#0D0D0D]/10 p-6 shadow-sm space-y-4">
        <div className="h-5 w-44 rounded bg-[#0D0D0D]/10" />
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-12 w-full rounded-xl bg-[#F5F5F5]" />
        ))}
      </div>
    </div>
  )
}
