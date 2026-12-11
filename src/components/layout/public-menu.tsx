"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { publicNavigation } from "@/constants/public-navigation";

export function PublicMenu() {
  const path = usePathname();

  // Store the path each menu state belongs to. Navigating to another
  // page makes these stale, which closes everything without an effect.
  const [mobileAt, setMobileAt] = useState<string | null>(null);
  const [submenuState, setSubmenuState] = useState<{
    path: string;
    label: string;
  } | null>(null);

  const mobile = mobileAt === path;
  const submenu =
    submenuState && submenuState.path === path ? submenuState.label : "";

  function closeAll() {
    setMobileAt(null);
    setSubmenuState(null);
  }

  // Escape closes the menu. setState runs inside an event callback,
  // which is what effects are meant for.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileAt(null);
        setSubmenuState(null);
      }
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
        {publicNavigation.map((item) => (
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

              {"children" in item && (
                <button
                  type="button"
                  aria-expanded={submenu === item.label}
                  aria-label={`Toggle ${item.label} submenu`}
                  onClick={() =>
                    setSubmenuState(
                      submenu === item.label
                        ? null
                        : { path, label: item.label },
                    )
                  }
                >
                  ⌄
                </button>
              )}
            </div>

            {"children" in item && submenu === item.label && (
              <div className="ig-submenu">
                {item.children.map((child) => (
                  <Link key={child.href} href={child.href} onClick={closeAll}>
                    {child.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>
    </div>
  );
}