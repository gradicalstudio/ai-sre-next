"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

// The section of the video gallery (the videos page, or the homepage slice),
// with its entrance animation: the heading (anything marked `data-intro-heading`)
// comes up like the hero's heading, then the cards come in one after
// another, settling into place from slightly smaller and lower, with a small
// overshoot. It plays when the section scrolls into
// view (straight away on the videos page, where it starts at the top). Until
// then they are hidden by CSS (globals.css, `[data-intro]`) from the server
// render, so nothing flashes on first.
//
// `animate` is off when a video is opening on arrival (/podcasts/<uid>): its
// modal measures the tile, which must not be mid-scale.
export default function VideosSection({
  animate = true,
  className,
  children,
  ...rest
}) {
  const ref = useRef(null);

  useEffect(() => {
    const section = ref.current;
    if (!animate || !section) return;
    const headings = [...section.querySelectorAll("[data-intro-heading]")];
    const cards = [...section.querySelectorAll("[data-intro-card]")];
    const targets = [...headings, ...cards];
    const done = () => {
      gsap.set(targets, { clearProps: "all" });
      section.removeAttribute("data-intro");
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done();
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(targets, { willChange: "filter, transform, opacity" });
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: "power4.out" },
        onComplete: done,
      });
      if (headings.length) {
        tl.fromTo(
          headings,
          { opacity: 0, y: 80, filter: "blur(10px)" },
          { opacity: 1, y: 0, filter: "blur(0px)", duration: 1.1 },
        );
      }
      if (cards.length) {
        // One after another. The movement overshoots (back.out); the fade and
        // blur use a plain ease, since an overshoot would push the opacity past 1
        // and the blur below 0.
        const stagger = 0.09;
        tl.fromTo(
          cards,
          { scale: 0.92, y: 32 },
          { scale: 1, y: 0, duration: 1.1, ease: "back.out(1.7)", stagger },
          headings.length ? "-=0.55" : 0,
        ).fromTo(
          cards,
          { opacity: 0, filter: "blur(8px)" },
          {
            opacity: 1,
            filter: "blur(0px)",
            duration: 0.8,
            ease: "power2.out",
            stagger,
          },
          "<",
        );
      }
      ScrollTrigger.create({
        trigger: section,
        start: "top 85%",
        once: true,
        onEnter: () => tl.play(),
      });
    }, section);

    return () => ctx.revert();
  }, [animate]);

  return (
    <section
      ref={ref}
      data-intro={animate ? "" : undefined}
      className={className}
      {...rest}
    >
      {children}
    </section>
  );
}
