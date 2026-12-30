import { useEffect, useState } from "react";

const SEASONS = {
  winter: ["#f1f5f9", "#090d16"],
  spring: ["#fdf8eb", "#14120a"],
  summer: ["#fff7ed", "#160f0a"],
  monsoon: ["#eef7f6", "#091514"],
  autumn: ["#fbf3ee", "#160e0b"],
};

const BY_MONTH = [
  "winter", "winter", "spring", "summer", "summer", "summer",
  "monsoon", "monsoon", "monsoon", "autumn", "autumn", "winter",
];

export const FESTIVAL_CALENDAR = {
  "01-01": { name: "New Year", icon: "🎆", greet: "Happy New Year", light: "#f3efff", dark: "#0f0c1d", accent: "#4f46e5" },
  "01-26": { name: "Republic Day", icon: "🇮🇳", greet: "Jai Hind", light: "#fff5eb", dark: "#0d160c", accent: "#ea580c" },
  "08-15": { name: "Independence Day", icon: "🇮🇳", greet: "Happy Independence Day", light: "#fff5eb", dark: "#0d160c", accent: "#15803d" },
  "2026-10-17": { name: "Durga Puja", icon: "🌺", greet: "Subho Sharodiya", light: "#fef1f0", dark: "#1a0b0b", accent: "#dc2626" },
  "2026-10-18": { name: "Durga Puja", icon: "🌺", greet: "Subho Maha Ashtami", light: "#fef1f0", dark: "#1a0b0b", accent: "#dc2626" },
  "2026-10-19": { name: "Durga Puja", icon: "🌺", greet: "Subho Maha Navami", light: "#fef1f0", dark: "#1a0b0b", accent: "#dc2626" },
  "2026-10-20": { name: "Vijayadashami", icon: "🌺", greet: "Subho Bijoya", light: "#fef1f0", dark: "#1a0b0b", accent: "#dc2626" },
  "2026-11-08": { name: "Diwali", icon: "🪔", greet: "Happy Diwali", light: "#fff7e0", dark: "#171106", accent: "#d97706" },
  "2027-03-10": { name: "Eid", icon: "🌙", greet: "Eid Mubarak", light: "#ecf9f2", dark: "#081711", accent: "#059669" },
  "2027-05-17": { name: "Eid al-Adha", icon: "🌙", greet: "Eid Mubarak", light: "#ecf9f2", dark: "#081711", accent: "#059669" },
  "2027-03-23": { name: "Holi", icon: "🎨", greet: "Happy Holi", light: "#fdf0f7", dark: "#190b15", accent: "#db2777" },
  "2027-10-06": { name: "Durga Puja", icon: "🌺", greet: "Subho Sharodiya", light: "#fef1f0", dark: "#1a0b0b", accent: "#dc2626" },
  "2027-10-07": { name: "Durga Puja", icon: "🌺", greet: "Subho Maha Ashtami", light: "#fef1f0", dark: "#1a0b0b", accent: "#dc2626" },
  "2027-10-08": { name: "Durga Puja", icon: "🌺", greet: "Subho Maha Navami", light: "#fef1f0", dark: "#1a0b0b", accent: "#dc2626" },
  "2027-10-09": { name: "Vijayadashami", icon: "🌺", greet: "Subho Bijoya", light: "#fef1f0", dark: "#1a0b0b", accent: "#dc2626" },
  "2027-10-29": { name: "Diwali", icon: "🪔", greet: "Happy Diwali", light: "#fff7e0", dark: "#171106", accent: "#d97706" },
  "12-25": { name: "Christmas", icon: "🎄", greet: "Merry Christmas", light: "#eef8f0", dark: "#0a160d", accent: "#16a34a" },
};

export const BRAND_SWATCHES = [
  { id: "Auto", label: "Auto (Festival)", hex: "#4f46e5" },
  { id: "Indigo", label: "Indigo", hex: "#4f46e5" },
  { id: "Blue", label: "Royal Blue", hex: "#1d4ed8" },
  { id: "Teal", label: "Teal", hex: "#0f766e" },
  { id: "Green", label: "Emerald", hex: "#15803d" },
  { id: "Amber", label: "Amber", hex: "#b45309" },
  { id: "Red", label: "Crimson", hex: "#b91c1c" },
  { id: "Purple", label: "Violet", hex: "#7e22ce" },
  { id: "Slate", label: "Slate", hex: "#334155" },
];

export function getActiveFestival() {
  const now = new Date();
  const mmdd = `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const test = new URLSearchParams(window.location.search).get("festival");
  const full = test || `${now.getFullYear()}-${mmdd}`;
  return FESTIVAL_CALENDAR[full] || FESTIVAL_CALENDAR[full.slice(5)] || null;
}

export function useThemeMode() {
  const [mode, setMode] = useState(() => localStorage.getItem("smarthrms-mode") || "light");
  const [swatch, setSwatch] = useState(() => localStorage.getItem("smarthrms-swatch") || "Auto");
  const [density, setDensity] = useState(() => localStorage.getItem("smarthrms-density") || "comfortable");

  useEffect(() => {
    localStorage.setItem("smarthrms-mode", mode);
    localStorage.setItem("smarthrms-swatch", swatch);
    localStorage.setItem("smarthrms-density", density);

    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const now = new Date();
      const fest = getActiveFestival();
      const [seasonLight, seasonDark] = SEASONS[BY_MONTH[now.getMonth()]];

      const pageLight = fest ? fest.light : seasonLight;
      const pageDark = fest ? fest.dark : seasonDark;

      const pickedObj = BRAND_SWATCHES.find((s) => s.id === swatch);
      const resolvedAccent =
        swatch === "Auto" ? (fest ? fest.accent : "#4f46e5") : pickedObj?.hex || "#4f46e5";

      const isDark = mode === "dark" || (mode === "system" && media.matches);
      const root = document.documentElement;

      root.classList.toggle("dark", isDark);
      root.setAttribute("data-density", density);
      root.style.setProperty("--page-light", pageLight);
      root.style.setProperty("--page-dark", pageDark);
      root.style.setProperty("--accent", resolvedAccent);
    };

    applyTheme();
    const timer = setInterval(applyTheme, 60000);
    media.addEventListener("change", applyTheme);
    return () => {
      clearInterval(timer);
      media.removeEventListener("change", applyTheme);
    };
  }, [mode, swatch, density]);

  return {
    mode,
    setMode,
    swatch,
    setSwatch,
    density,
    setDensity,
    festival: getActiveFestival(),
  };
}
