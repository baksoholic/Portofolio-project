import { Skeleton } from "@/components/ui/skeleton";

export function PageSkeleton({ fullScreen = false }) {
  return (
    <div
      className={
        fullScreen
          ? "min-h-screen bg-[#F4F4F5] p-6 sm:p-10 lg:p-12"
          : "p-4 sm:p-8 lg:p-12 max-w-[1600px]"
      }
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman"
    >
      <div className="space-y-2 mb-8">
        <Skeleton className="h-3 w-32 rounded-sm bg-slate-200/80" />
        <Skeleton className="h-9 w-64 rounded-sm bg-slate-200/90" />
        <Skeleton className="h-4 w-96 max-w-full rounded-sm bg-slate-200/70" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-sm border border-[#E4E4E7] bg-white p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-20 rounded-sm bg-slate-200/80" />
              <Skeleton className="h-5 w-5 rounded-sm bg-slate-200/80" />
            </div>
            <Skeleton className="h-9 w-16 rounded-sm bg-slate-200/90" />
          </div>
        ))}
      </div>

      <div className="rounded-sm border border-[#E4E4E7] bg-white p-6 space-y-3">
        <Skeleton className="h-4 w-48 rounded-sm bg-slate-200/80 mb-4" />
        <Skeleton className="h-10 w-full rounded-sm bg-slate-200/60" />
        <Skeleton className="h-10 w-full rounded-sm bg-slate-200/50" />
        <Skeleton className="h-10 w-5/6 rounded-sm bg-slate-200/50" />
      </div>
    </div>
  );
}

export default PageSkeleton;
