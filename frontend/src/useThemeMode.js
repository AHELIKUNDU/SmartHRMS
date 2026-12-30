import { useEffect, useState } from "react";

export function useThemeMode() {
  const [mode, setMode] = useState(() => localStorage.getItem("smarthrms-mode") || "light");

  useEffect(() => {
    localStorage.setItem("smarthrms-mode", mode);
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const apply = () => {
      const isDark = mode === "dark" || (mode === "system" && media.matches);
      document.documentElement.classList.toggle("dark", isDark);
    };

    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [mode]);

  return [mode, setMode];
}
