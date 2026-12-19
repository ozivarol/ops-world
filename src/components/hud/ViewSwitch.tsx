import Link from "next/link";
import styles from "./ViewSwitch.module.css";

const VIEWS = [
  { id: "rooms", label: "Odalar", href: "/" },
  { id: "galaxy", label: "Galaksi", href: "/galaxy" },
] as const;

/** Switches between the two worlds while both are being tried out. */
export function ViewSwitch({ current }: { current: (typeof VIEWS)[number]["id"] }) {
  return (
    <nav className={styles.switch} aria-label="Görünüm">
      {VIEWS.map(({ id, label, href }) => (
        <Link key={id} href={href} aria-current={id === current ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
