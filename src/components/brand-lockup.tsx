import Image from "next/image";
import Link from "next/link";

export default function BrandLockup({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand-lockup" href={href} aria-label="Make My Marriage — Plan your wedding together">
      <Image className="brand-lockup-mark" src="/brand-mark.svg" alt="" width={48} height={48} priority />
      <span className="brand-lockup-copy">
        <strong>Make My Marriage</strong>
        <span>Plan your wedding, together.</span>
      </span>
    </Link>
  );
}
