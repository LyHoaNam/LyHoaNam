// Calls back with the index of the last element whose top is above a line in the viewport (-1 for none).
// The observed area reaches far above the page, so a jump past several elements still reports all of them.
export function observePassed(elements: HTMLElement[], linePercent: number, onChange: (index: number) => void) {
  const passed = new Set<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) passed.add(entry.target);
      else passed.delete(entry.target);
    }
    onChange(elements.findLastIndex((element) => passed.has(element)));
  }, { rootMargin: `1000000px 0px ${linePercent - 100}% 0px` });
  elements.forEach((element) => observer.observe(element));
  return () => observer.disconnect();
}
