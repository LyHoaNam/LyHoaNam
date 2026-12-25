import Portfolio from "@/components/portfolio";

export default function HomePage() {
  // Runs at build time, so server and browser start from the same month.
  return <Portfolio buildMonth={new Date().toISOString().slice(0, 7)} />;
}
