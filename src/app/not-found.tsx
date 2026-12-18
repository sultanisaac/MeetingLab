import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-navy-800 px-4 text-center text-neutral-0">
      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-signal-500/40 bg-navy-950 text-signal-500">
        <Compass className="h-6 w-6" />
      </span>
      <p className="mt-5 font-lab text-xs font-bold uppercase tracking-widest text-signal-500">
        ERROR 404 · COORDINATE NOT FOUND
      </p>
      <h1 className="mt-2 text-h1 text-neutral-0">This room isn&apos;t on our floorplan</h1>
      <p className="mt-3 max-w-md text-sm text-neutral-300">
        The page you requested may have moved or expired during a demo reset. Jump back to the
        Central Jakarta lobby or browse available meeting rooms.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Return to MeetingLab
          </Link>
        </Button>
        <Button asChild size="lg" variant="outlineDark">
          <Link href="/rooms">Browse meeting rooms</Link>
        </Button>
      </div>
    </main>
  );
}

