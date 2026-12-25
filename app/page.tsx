import { preload } from "react-dom";
import { MODEL_URL } from "@/components/model-url";
import Portfolio from "@/components/portfolio";

export default function HomePage() {
  // Otherwise the model waits until the 3D code has loaded and run. Low, so text, fonts and the poster still come first.
  preload(MODEL_URL, { as: "fetch", crossOrigin: "anonymous", fetchPriority: "low" });
  // Runs at build time, so server and browser start from the same month.
  return <Portfolio buildMonth={new Date().toISOString().slice(0, 7)} />;
}
