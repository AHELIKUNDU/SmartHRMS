import "./theme.css";

const COLOURS = { Blue: "#1d4ed8", Green: "#15803d", Purple: "#7e22ce" };
const root = document.documentElement;
const picker = document.createElement("select");
picker.setAttribute("aria-label", "Theme colour");
picker.id = "theme-picker";
for (const [name, value] of Object.entries(COLOURS)) picker.add(new Option(name, value));
picker.value = localStorage.getItem("accent") ?? COLOURS.Blue;

function apply() {
  const hour = new Date().getHours();
  root.dataset.mode = hour >= 18 || hour < 6 ? "dark" : "light"; // follows the time of day
  root.style.setProperty("--accent", picker.value);
}

picker.onchange = () => {
  localStorage.setItem("accent", picker.value);
  apply();
};
document.body.append(picker);
apply();
setInterval(apply, 60000);
