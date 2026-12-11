import Link from "next/link";
import Logo from "./Logo";

export default function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="brand" aria-label="Exam Portal home">
      <span className="brand-mark">
        <Logo size={30} />
      </span>
      {!compact && (
        <span className="brand-text">
          <strong>Exam</strong>
          <span>Portal</span>
        </span>
      )}
    </Link>
  );
}
