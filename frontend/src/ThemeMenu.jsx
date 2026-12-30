
import { useState, useRef, useEffect } from "react";
import { BRAND_SWATCHES } from "./useThemeMode.js";

export default function ThemeMenu({ mode, setMode, swatch, setSwatch, density, setDensity }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Customize Theme & Appearance"
        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: "var(--accent, #4f46e5)" }}
        />
        <span>{mode === "light" ? "☀️ Light" : mode === "dark" ? "🌙 Dark" : "💻 Auto"}</span>
        <span className="text-[10px] text-slate-400">▾</span>
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Appearance Mode</p>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
            {[
              ["light", "☀️ Light"],
              ["dark", "🌙 Dark"],
              ["system", "💻 Auto"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`cursor-pointer rounded-md py-1 text-center transition ${
                  mode === id ? "text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
                style={mode === id ? { backgroundColor: "var(--accent, #4f46e5)" } : undefined}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Brand &amp; Festival Accent
          </p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {BRAND_SWATCHES.map((s) => {
              const active = swatch === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  title={s.label}
                  onClick={() => setSwatch(s.id)}
                  className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 transition ${
                    active ? "scale-110 border-slate-900 ring-2 ring-slate-300" : "border-white shadow-xs"
                  }`}
                  style={{ backgroundColor: s.hex }}
                >
                  {s.id === "Auto" && <span className="text-[10px] text-white">🪐</span>}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Selected: <strong className="text-slate-700">{swatch}</strong>
          </p>

          {setDensity && (
            <>
              <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Layout Density</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
                {[
                  ["comfortable", "Comfortable"],
                  ["compact", "Compact"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDensity(id)}
                    className={`cursor-pointer rounded-md py-1 text-center transition ${
                      density === id ? "text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                    style={density === id ? { backgroundColor: "var(--accent, #4f46e5)" } : undefined}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
