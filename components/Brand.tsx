import Image from "next/image";
import Link from "next/link";

export default function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="brand" aria-label="Sobadhanavi Question home">
      <span className="brand-mark">
        <Image src="/logo-mark.png" alt="" width={34} height={34} priority />
      </span>
      {!compact && (
        <span className="brand-text">
          <strong>Sobadhanavi</strong>
          <span>Question</span>
        </span>
      )}
    </Link>
  );
}
