import { useLayoutEffect, useState } from "react";

const STORAGE_KEY = "andromeda-theme";

export default function ThemeToggle() {
  const [isLight, setIsLight] = useState(
    () => localStorage.getItem(STORAGE_KEY) === "light",
  );

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = isLight ? "light" : "dark";
  }, [isLight]);

  return (
    <button
      type="button"
      aria-pressed={isLight}
      onClick={() => {
        const nextIsLight = !isLight;
        setIsLight(nextIsLight);
        localStorage.setItem(STORAGE_KEY, nextIsLight ? "light" : "dark");
      }}
      className="rounded-md border border-current bg-content px-3 py-2 text-sm font-medium text-primary hover:text-highlight"
    >
      מצב בהיר
    </button>
  );
}
