const COLOURS = { Blue: "#1d4ed8", Brown: "#795548", Red: "#b91c1c", Green: "#15803d", Yellow: "#a16207" };

export default function ColourPicker() {
  function choose(colour) {
    localStorage.setItem("accent", colour);
    document.documentElement.style.setProperty("--accent", colour);
  }
  return (
    <div className="flex items-center justify-end gap-2 px-4 pt-3 text-sm">
      <span>Portal colour</span>
      {Object.entries(COLOURS).map(([name, colour]) => (
        <button key={name} type="button" title={name} aria-label={name} onClick={() => choose(colour)}
          className="h-6 w-6 rounded-full border-2 border-white shadow" style={{ background: colour }} />
      ))}
    </div>
  );
}