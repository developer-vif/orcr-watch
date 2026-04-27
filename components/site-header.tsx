import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/88 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 py-3">
        <Link href="/" className="inline-flex items-center gap-3 font-semibold">
          <Image
            src="/favicon.ico"
            alt=""
            width={44}
            height={44}
            unoptimized
            className="size-11 shrink-0 rounded-full shadow-sm shadow-primary/20"
          />
          <span>OR/CR Watch PH</span>
        </Link>
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link href="/privacy">Privacy</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/#submit">Submit report</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
