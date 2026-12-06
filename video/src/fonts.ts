import { continueRender, delayRender } from "remotion";

let fontsLoaded = false;

export const FONT_SANS = "'Inter', -apple-system, BlinkMacSystemFont, sans-serif";
export const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";
export const FONT_FA = "'Vazirmatn', 'Tahoma', sans-serif";

export function ensureFontsLoaded(): void {
  if (fontsLoaded || typeof document === "undefined") {
    return;
  }
  fontsLoaded = true;
  const handle = delayRender("Loading Google Fonts (Inter, JetBrains Mono, Vazirmatn)");

  const linkId = "mixwatch-remotion-fonts";
  if (!document.getElementById(linkId)) {
    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&family=Vazirmatn:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
  }

  Promise.race([
    document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]).finally(() => {
    continueRender(handle);
  });
}
