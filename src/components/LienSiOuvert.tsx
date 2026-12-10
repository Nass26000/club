import Link from "next/link";

/** Un lien si son module est ouvert, sinon la même carte, sans lien (D103). */
export function LienSiOuvert({
  ouvert,
  href,
  className,
  children,
  ...reste
}: {
  ouvert: boolean;
  href: string;
  className: string;
  children: React.ReactNode;
  "data-test"?: string;
}) {
  return ouvert ? (
    <Link href={href} className={className} {...reste}>
      {children}
    </Link>
  ) : (
    <div className={className} {...reste}>
      {children}
    </div>
  );
}
