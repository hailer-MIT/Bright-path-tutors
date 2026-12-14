/*
 * Runs before first paint so a saved dark theme never flashes light.
 * Served from our own origin (CSP-friendly: no inline script, no eval).
 * Keep the storage key in sync with src/lib/theme.tsx.
 */
(function () {
  try {
    var stored = window.localStorage.getItem("raey-theme");
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    var dark = stored === "dark" || (stored !== "light" && prefersDark);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  } catch (error) {
    /* Storage or matchMedia blocked: fall back to the light defaults. */
  }
})();
