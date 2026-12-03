import { Moon, Sun } from "lucide-react";
import { useLang, T } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLang();
  const nextMode = theme === "dark" ? t("light mode") : t("dark mode");
  return (
    <button type="button" onClick={toggleTheme} aria-label={`${t("Switch to")} ${nextMode}`}
      className={`inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}>
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      <span><T>Switch to</T> {nextMode}</span>
    </button>
  );
}
