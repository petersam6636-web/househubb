
"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

import  gsap  from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother as GScrollSmoother } from "gsap/ScrollSmoother";

gsap.registerPlugin(ScrollTrigger, GScrollSmoother);

type ScrollSmootherProps = {
  children: ReactNode;
  smooth?: number;
};

export default function ScrollSmoother({
  children,
  smooth = 1.4,
}: ScrollSmootherProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;

    if (!wrapper || !content) return;

    // Respect users who prefer reduced motion.
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) return;

    const smoother = GScrollSmoother.create({
      wrapper,
      content,

      // Lower values feel more responsive.
      smooth,

      // Very light smoothing on touch devices.
      smoothTouch: 0.1,

      // Keep scrolling simple and lightweight.
      effects: false,

      // Helps reduce mobile viewport resize jumps.
      ignoreMobileResize: true,
    });

    return () => {
      smoother.kill();
    };
  }, [smooth]);

  return (
    <div id="smooth-wrapper" ref={wrapperRef}>
      <div id="smooth-content" ref={contentRef}>
        {children}
      </div>
    </div>
  );
}