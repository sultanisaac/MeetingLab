import { Skeleton } from '@/components/ui/skeleton';

export default function GlobalLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-12 sm:px-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-5 w-96 max-w-full" />
      <div className="grid gap-6 md:grid-cols-3">
        <Skeleton className="h-56 rounded-[20px]" />
        <Skeleton className="h-56 rounded-[20px]" />
        <Skeleton className="h-56 rounded-[20px]" />
      </div>
    </div>
  );
}

