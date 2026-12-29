// [light background, dark background]
const SEASONS = {
  winter: ["#eef4fb", "#0f172a"],
  spring: ["#fdf7e3", "#1f1b0b"],
  summer: ["#fff4e8", "#22150c"],
  monsoon: ["#e9f6f4", "#0b1f1e"],
  autumn: ["#fbf0e9", "#21140f"],
};
const BY_MONTH = ["winter", "winter", "spring", "summer", "summer", "summer", "monsoon", "monsoon", "monsoon", "autumn", "autumn", "winter"];

const FESTIVALS = {
  "01-01": ["#f1ecfd", "#1a1433"],
  "01-26": ["#fff1e0", "#14210f"],
  "08-15": ["#fff1e0", "#14210f"],
  "2027-03-10": ["#e8f8ef", "#0a2117"],
  "2027-05-17": ["#e8f8ef", "#0a2117"],
  "2027-03-23": ["#fdeaf5", "#2a0f22"],
  "2027-10-06": ["#fdecea", "#2a0f0f"],
  "2027-10-07": ["#fdecea", "#2a0f0f"],
  "2027-10-08": ["#fdecea", "#2a0f0f"],
  "2027-10-09": ["#fdecea", "#2a0f0f"],
  "2027-10-29": ["#fff3d1", "#241a05"],
  "12-25": ["#ebf6ec", "#0d1f12"],
};

const update = () => {
  const now = new Date();
  const day = `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const test = new URLSearchParams(window.location.search).get("festival");
  const date = test || `${now.getFullYear()}-${day}`;
  const [light, dark] = FESTIVALS[date] || FESTIVALS[date.slice(5)] || SEASONS[BY_MONTH[now.getMonth()]];
  const root = document.documentElement;
  root.style.setProperty("--page-light", light);
  root.style.setProperty("--page-dark", dark);
  root.classList.toggle("dark", window.matchMedia("(prefers-color-scheme: dark)").matches);
};

document.documentElement.style.setProperty("--accent", localStorage.getItem("accent") || "#1d4ed8");
update();
setInterval(update, 60000);