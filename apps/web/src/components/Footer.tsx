import { Container } from "./ui/Container";

const links = [
  { label: "Get the app", href: "#" },
  { label: "Support", href: "/support" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-paper py-5">
      <Container>
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-[13px] text-faint">
            © {new Date().getFullYear()} TradePals. All rights reserved.
          </p>
          <nav className="flex items-center gap-5">
            {links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                className="text-[13px] text-muted transition-colors hover:text-ink"
              >
                {l.label}
              </a>
            ))}
          </nav>
        </div>
      </Container>
    </footer>
  );
}
