import { setTheme, useTheme } from "../lib/theme";

export default function ThemeToggle() {
  const isLight = useTheme() === "light";

  return (
    <button
      type="button"
      aria-label="מצב בהיר"
      aria-pressed={isLight}
      onClick={() => setTheme(isLight ? "dark" : "light")}
      className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-surface-muted px-3 text-sm font-medium text-primary transition-colors hover:bg-surface-hover"
    >
      <span aria-hidden="true" className="text-base leading-none text-accent">
        {isLight ? "☀︎" : "☾"}
      </span>
      <span className="hidden lg:inline">מצב {isLight ? "בהיר" : "כהה"}</span>
    </button>
  );
}
