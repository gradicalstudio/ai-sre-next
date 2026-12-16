"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { PrismicNextLink, PrismicNextImage } from "@prismicio/next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import NavDropdown from "../NavDropdown";
import ArrowAsset from "../ArrowAsset";
import { useEventsStore } from "@/store/eventsStore";
import { getHashId, getSectionId, isOnLinkPage } from "@/lib/nav";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import NavCtaButton from "./NavCtaButton";
gsap.registerPlugin(ScrollTrigger);

const MenuIcon = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

const CloseIcon = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const DROPDOWN_ITEMS = [
  { label: "Upcoming Events", tab: "upcoming" },
  { label: "Past Events", tab: "past" },
];

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const HeaderClient = ({ brand_logo, nav_links = [], nav_cta }) => {
  const pathname = usePathname();
  const [activeId, setActiveId] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [eventsAccordionOpen, setEventsAccordionOpen] = useState(false);
  const menuToggleRef = useRef(null);
  const mobileNavRef = useRef(null);
  const eventsTriggerRef = useRef(null);
  const logoRef = useRef(null);
  const desktopNavRef = useRef(null);
  const desktopCtaRef = useRef(null);
  const mobileCtaRef = useRef(null);

  const activeEventTab = useEventsStore((state) => state.activeTab);
  const setActiveEventTab = useEventsStore((state) => state.setActiveTab);

  const isFieldEmpty = (field) => !field || field.link_type === "Any";

  useEffect(() => {
    // The sections whose visibility lights a dot: a link's own #section, or the
    // homepage section of a page link (see lib/nav.js).
    const ids = [...new Set(nav_links.map(getSectionId).filter(Boolean))];
    if (ids.length === 0) return;
    // A page link's section (e.g. the video gallery) can be taller than the
    // screen, which the start/end points below (made for shorter sections) don't
    // suit: it is lit while the section covers the middle of the screen.
    const pageSections = new Set(
      nav_links.filter((l) => !getHashId(l)).map(getSectionId),
    );

    // Not every section is on every page (the homepage has them; the podcasts
    // page has none), so each gets its trigger as it appears, and a missing one
    // never holds the others back.
    let build = null;
    let mo;
    let stopWatching;

    const mm = gsap.matchMedia();
    mm.add(
      {
        isMobile: "(max-width: 1023px)",
        isLg: "(min-width: 1024px) and (max-width: 1279px)",
        isXl: "(min-width: 1280px) and (max-width: 1535px)",
        is2xl: "(min-width: 1536px) and (max-width: 1799px)",
        is4xl: "(min-width: 1800px)",
      },
      (context) => {
        const { isMobile, isLg, isXl, is2xl, is4xl } = context.conditions;

        const getStart = () => {
          if (isMobile) return "top 40%";
          if (isLg) return "bottom bottom-=150";
          if (isXl) return "bottom bottom";
          if (is2xl) return "90% bottom";
          if (is4xl) return "bottom bottom";
          return "bottom bottom";
        };

        const triggers = new Map();
        build = () => {
          for (const id of ids) {
            const el = document.getElementById(id);
            if (!el || triggers.has(id)) continue;
            triggers.set(
              id,
              ScrollTrigger.create({
                trigger: el,
                start: pageSections.has(id) ? "top center" : getStart(),
                end: pageSections.has(id)
                  ? "bottom center"
                  : isMobile
                    ? "bottom 70%"
                    : "20% 0%",
                // markers: process.env.NODE_ENV === "development",
                onEnter: () => setActiveId(id),
                onEnterBack: () => setActiveId(id),
                onLeave: () => setActiveId((cur) => (cur === id ? null : cur)),
                onLeaveBack: () =>
                  setActiveId((cur) => (cur === id ? null : cur)),
              }),
            );
          }
        };
        build();

        return () => {
          triggers.forEach((t) => t.kill());
          triggers.clear();
          build = null;
        };
      },
    );

    // Slices load lazily, so pick sections up as they show up; give up after a
    // while (on a page without them they never will).
    if (!ids.every((id) => document.getElementById(id))) {
      mo = new MutationObserver(() => {
        build?.();
        if (ids.every((id) => document.getElementById(id))) mo.disconnect();
      });
      mo.observe(document.body, { childList: true, subtree: true });
      stopWatching = setTimeout(() => mo.disconnect(), 8000);
    }

    let resizeTimeout;
    const debouncedResize = () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => ScrollTrigger.refresh(), 200);
    };
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("resize", debouncedResize);
    window.addEventListener("orientationchange", refresh);

    return () => {
      mo?.disconnect();
      clearTimeout(stopWatching);
      mm.revert();
      window.removeEventListener("resize", debouncedResize);
      window.removeEventListener("orientationchange", refresh);
      clearTimeout(resizeTimeout);
    };
  }, [nav_links]);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const targets = [
      logoRef.current,
      ...(desktopNavRef.current
        ? desktopNavRef.current.querySelectorAll(":scope > *")
        : []),
      desktopCtaRef.current,
      mobileCtaRef.current,
      menuToggleRef.current,
    ].filter(Boolean);

    if (prefersReduced) {
      gsap.set(targets, { opacity: 1, filter: "blur(0px)" });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(targets, { filter: "blur(16px)", x: -24 });

      const tl = gsap.timeline({ defaults: { ease: "power4.out" } });

      tl.to(logoRef.current, {
        opacity: 1,
        filter: "blur(0px)",
        x: 0,
        duration: 1,
      })
        .to(
          desktopNavRef.current
            ? desktopNavRef.current.querySelectorAll(":scope > *")
            : [],
          {
            opacity: 1,
            filter: "blur(0px)",
            x: 0,
            duration: 0.9,
            stagger: 0.08,
          },
          "-=0.6",
        )
        .to(
          [
            desktopCtaRef.current,
            mobileCtaRef.current,
            menuToggleRef.current,
          ].filter(Boolean),
          { opacity: 1, filter: "blur(0px)", x: 0, duration: 0.7 },
          "-=0.4",
        )
        .set(targets, { clearProps: "opacity,filter,transform" });
    });

    return () => ctx.revert();
    // Runs once on mount only - nav_links is a fresh array reference from the
    // server component on every parent render, and re-running this would
    // replay the blur/opacity intro (flashing the nav back to hidden).
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const panel = mobileNavRef.current;
    const items = panel ? panel.querySelectorAll(":scope > *") : [];
    if (items.length === 0) return;

    if (prefersReduced) {
      gsap.set(items, { opacity: 1, filter: "blur(0px)", x: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(items, { opacity: 0, filter: "blur(16px)", x: -24 });
      gsap.to(items, {
        opacity: 1,
        filter: "blur(0px)",
        x: 0,
        duration: 0.7,
        stagger: 0.06,
        ease: "power4.out",
        onComplete: () =>
          gsap.set(items, { clearProps: "opacity,filter,transform" }),
      });
    });

    return () => ctx.revert();
  }, [mobileOpen]);

  const closeMobileMenu = useCallback(({ returnFocus = true } = {}) => {
    setMobileOpen(false);
    setEventsAccordionOpen(false);
    if (returnFocus) {
      menuToggleRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    const panel = mobileNavRef.current;
    const focusables = panel
      ? Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR))
      : [];
    focusables[0]?.focus();

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMobileMenu();
        return;
      }
      if (e.key !== "Tab" || focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.documentElement.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen, eventsAccordionOpen, closeMobileMenu]);

  // A link's dot is lit while its section is in view, or while on the page it
  // leads to (e.g. /podcasts and the videos under it).
  const isLinkActive = (item) => {
    const sectionId = getSectionId(item);
    return Boolean(
      (sectionId && sectionId === activeId) || isOnLinkPage(pathname, item),
    );
  };

  const handleNavClick = (e, id) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      // Not on the page that has this section (e.g. on /podcasts): go there.
      window.location.assign(`/#${id}`);
    }
    closeMobileMenu({ returnFocus: false });
  };

  const handleMobileEventClick = (tab) => {
    setActiveEventTab(tab);
    closeMobileMenu({ returnFocus: false });

    setTimeout(() => {
      document.getElementById("events")?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  };

  return (
    <header className=" sticky top-0 z-500 bg-[#04050F] text-white">
      <div className="max-w-[1920px] mx-auto flex items-center justify-between px-4 lg:px-9 h-16 lg:h-15">
        {/* Brand logo */}
        <Link
          ref={logoRef}
          href="/"
          style={{ opacity: 0 }}
          className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3FD9FB]"
        >
          <PrismicNextImage
            field={brand_logo}
            className="h-8 lg:h-8 w-auto cursor-pointer"
          />
        </Link>

        <div className="flex items-center gap-10">
          {/* Desktop nav */}
          <nav
            ref={desktopNavRef}
            aria-label="Primary"
            className="hidden lg:flex font-mono text-white items-center gap-8"
          >
            {nav_links.map((item, index) => {
              const id = getHashId(item);
              const isActive = isLinkActive(item);
              const isEventsLink =
                item.text?.toLowerCase() === "events" || id === "events";

              if (isEventsLink) {
                return (
                  <div key={item.key ?? index} style={{ opacity: 0 }}>
                    <NavDropdown item={item} isActive={isActive} />
                  </div>
                );
              }

              return (
                <a
                  key={item.key ?? index}
                  href={item?.url ?? "#"}
                  style={{ opacity: 0 }}
                  aria-current={isActive ? "location" : undefined}
                  onClick={(e) => {
                    if (id) {
                      handleNavClick(e, id);
                    } else if (!item?.url) {
                      e.preventDefault();
                    }
                  }}
                  className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wide transition-colors rounded-sm  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3FD9FB] ${
                    isActive ? "text-white" : "text-white hover:text-white/80"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2  rounded-full inline-block transition-colors ${
                      isActive
                        ? "bg-[#FF6A50]"
                        : "bg-transparent border border-white"
                    }`}
                  />
                  {item.text}
                </a>
              );
            })}
          </nav>

          {/* Desktop CTA */}
          {/* Desktop CTA */}
          {!isFieldEmpty(nav_cta) && (
            <div ref={desktopCtaRef} style={{ opacity: 0 }}>
              <NavCtaButton field={nav_cta} className="hidden lg:block">
                {nav_cta?.text || "Register for Meetup"}
              </NavCtaButton>
            </div>
          )}
        </div>

        {/* Mobile: CTA + hamburger */}
        <div className="flex lg:hidden items-center gap-4">
          {!isFieldEmpty(nav_cta) && (
            <PrismicNextLink
              ref={mobileCtaRef}
              field={nav_cta}
              target="_blank"
              rel="noopener noreferrer"
              style={{ opacity: 0 }}
              className="flex items-center gap-1.5 text-xs font-medium rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3FD9FB] touch-manipulation"
            >
              {nav_cta?.text || "Register for Meetup"}
              <span className="sr-only"> (opens in a new tab)</span>
              <span className="text-[#FF6A50]">
                <ArrowAsset arrowAssetClass="size-4 mt-px" />
              </span>
            </PrismicNextLink>
          )}

          <button
            ref={menuToggleRef}
            type="button"
            onClick={() =>
              mobileOpen
                ? closeMobileMenu({ returnFocus: false })
                : setMobileOpen(true)
            }
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            style={{ opacity: 0 }}
            className="cursor-pointer p-2.5 -m-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3FD9FB] touch-manipulation"
          >
            {mobileOpen ? <CloseIcon size={24} /> : <MenuIcon size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile menu panel */}
      {mobileOpen && (
        <nav
          id="mobile-nav"
          aria-label="Primary"
          ref={mobileNavRef}
          className="lg:hidden absolute top-full inset-x-0 flex flex-col gap-1 px-4 pb-6 max-h-[calc(100vh-4rem)] overflow-y-auto bg-[#04050F] border-t border-white/10 overscroll-contain"
        >
          {nav_links.map((item, index) => {
            const id = getHashId(item);
            const isActive = isLinkActive(item);
            const isEventsLink =
              item.text?.toLowerCase() === "events" || id === "events";

            if (isEventsLink) {
              return (
                <div key={item.key ?? index}>
                  {/* Accordion trigger */}
                  <button
                    ref={eventsTriggerRef}
                    type="button"
                    onClick={() => setEventsAccordionOpen((prev) => !prev)}
                    aria-expanded={eventsAccordionOpen}
                    aria-controls="mobile-events-panel"
                    className={`flex items-center justify-between w-full py-3 text-base font-medium uppercase tracking-wide transition-colors rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3FD9FB] touch-manipulation ${
                      isActive ? "text-white" : "text-white/50"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`w-2 h-2 rounded-full inline-block shrink-0 transition-colors ${
                          isActive
                            ? "bg-[#FF6A50]"
                            : "bg-transparent border border-white/30"
                        }`}
                      />
                      {item.text}
                    </span>
                    {/* Chevron rotates when open */}
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      focusable="false"
                      className={`motion-safe:transition-transform motion-safe:duration-200 ${eventsAccordionOpen ? "rotate-180" : ""}`}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {/* Accordion body */}
                  {eventsAccordionOpen && (
                    <div
                      id="mobile-events-panel"
                      className="flex flex-col pl-5 mb-2 border-l border-white/10"
                    >
                      {DROPDOWN_ITEMS.map(({ label, tab }) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => handleMobileEventClick(tab)}
                          aria-current={
                            isActive && activeEventTab === tab
                              ? "true"
                              : undefined
                          }
                          className="flex items-center gap-2 py-2.5 text-sm font-medium uppercase tracking-wide transition-colors text-left rounded-sm  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3FD9FB] touch-manipulation"
                        >
                          {/* only orange when this tab is active AND user is in the events section */}
                          <span
                            aria-hidden="true"
                            className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                              isActive && activeEventTab === tab
                                ? "bg-[#FF6A50]"
                                : "bg-transparent border border-white/30"
                            }`}
                          />
                          <span
                            className={
                              isActive && activeEventTab === tab
                                ? "text-white"
                                : "text-white/50"
                            }
                          >
                            {label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <a
                key={item.key ?? index}
                href={item?.url ?? "#"}
                aria-current={isActive ? "location" : undefined}
                onClick={(e) => {
                  if (id) {
                    handleNavClick(e, id);
                  } else if (!item?.url) {
                    e.preventDefault();
                  }
                }}
                className={`flex items-center gap-3 py-3 text-base font-medium uppercase tracking-wide transition-colors rounded-sm  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3FD9FB] touch-manipulation ${
                  isActive ? "text-white" : "text-white/50"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full inline-block shrink-0 transition-colors ${
                    isActive
                      ? "bg-[#FF6A50]"
                      : "bg-transparent border border-white/30"
                  }`}
                />
                {item.text}
              </a>
            );
          })}
        </nav>
      )}
    </header>
  );
};

export default HeaderClient;
