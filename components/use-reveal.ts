import { useEffect, useRef } from "react";

// Marks an element "armed" until it scrolls into view, then "done"; app/motion.css draws the difference.
// `margin` is how far above the bottom edge that happens, in % of the screen.
// Nothing is hidden without JavaScript, with reduced motion, or when the element is already on screen.
export function useReveal<T extends HTMLElement>(margin = 20) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches || element.getBoundingClientRect().top < window.innerHeight) return;
    element.dataset.reveal = "armed";
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      element.dataset.reveal = "done";
      observer.disconnect();
    }, { rootMargin: `0px 0px -${margin}% 0px` });
    observer.observe(element);
    return () => {
      observer.disconnect();
      delete element.dataset.reveal;
    };
  }, [margin]);
  return ref;
}
