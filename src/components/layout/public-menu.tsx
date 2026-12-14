"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { publicNavigation } from "@/constants/public-navigation";

export function PublicMenu({ items }: { items?: { label: string; href: string }[] }) {
  const path = usePathname();

  // Store the path the mobile menu was opened on. Navigating to another
  // page makes it stale, which closes the menu without an effect.
  const [mobileAt, setMobileAt] = useState<string | null>(null);
  const mobile = mobileAt === path;

  function closeAll() {
    setMobileAt(null);
  }

  // Escape closes the menu. setState runs inside an event callback,
  // which is what effects are meant for.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileAt(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="ig-menu-wrap">
      <button
        type="button"
        className="ig-mobile-toggle"
        aria-expanded={mobile}
        aria-controls="ig-nav"
        onClick={() => setMobileAt(mobile ? null : path)}
      >
        ☰ <span>Menu</span>
      </button>

      <nav
        id="ig-nav"
        className={"ig-menu" + (mobile ? " ig-menu-open" : "")}
        aria-label="Main navigation"
      >
        {(items ?? publicNavigation).map((item) => (
          <div className="ig-nav-item" key={item.href}>
            <div className="ig-nav-line">
              <Link
                href={item.href}
                className={path === item.href ? "ig-active" : ""}
                aria-current={path === item.href ? "page" : undefined}
                onClick={closeAll}
              >
                {item.label}
              </Link>
            </div>
          </div>
        ))}
      </nav>
    </div>
  );
}