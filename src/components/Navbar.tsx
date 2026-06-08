import Image from "next/image";
import { Container } from "./ui/Container";
import { AppStoreBadge } from "./ui/AppStoreBadge";

export default function Navbar() {
  return (
    <header className="border-b border-line">
      <Container>
        <div className="flex h-16 items-center justify-between">
          <a href="#" className="flex items-center gap-2.5">
            <Image
              src="/app-icon.png"
              alt="TradePals"
              width={36}
              height={36}
              quality={100}
              priority
              className="h-9 w-9 rounded-[9px]"
            />
            <span className="text-[19px] font-semibold tracking-tight text-ink">
              TradePals
            </span>
          </a>
          <AppStoreBadge href="#" size="sm" />
        </div>
      </Container>
    </header>
  );
}
