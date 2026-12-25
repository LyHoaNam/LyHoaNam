const paths = {
  down: "M8 3v10M3.5 8.5 8 13l4.5-4.5",
  up: "M8 13V3M3.5 7.5 8 3l4.5 4.5",
  right: "M3 8h10M8.5 3.5 13 8l-4.5 4.5",
  external: "M4.5 11.5l7-7M5.5 4.5h6v6",
  menu: "M2.5 5h11M2.5 11h11",
  panel: "M2 3h12v10H2zM9.5 3v10",
  note: "M3 5h10M3 10.5h6",
  question: "M5 5.5a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1-1.5 2.1M8 13.6v.1",
  check: "M3 8.5l3.5 3.5L13 4.5",
  close: "M3.5 3.5l9 9M12.5 3.5l-9 9",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  );
}
