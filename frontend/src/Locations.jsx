import { useEffect, useRef, useState } from "react";
import { api } from "./services/api";

const input = "rounded border border-slate-300 px-3 py-2";
const button = "cursor-pointer rounded bg-blue-700 px-3 py-1 text-white";

function loadMaps() {
  window.mapsReady ??= new Promise((resolve, reject) => {
    const key = import.meta.env.VITE_GOOGLE_MAPS_KEY;
    if (!key) return reject(new Error("Add your map key to frontend/.env.local"));
    const script = document.createElement("script");
    window.initMaps = resolve;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&callback=initMaps`;
    script.onerror = () => reject(new Error("Google Maps did not load"));
    document.head.append(script);
  });
  return window.mapsReady;
}

export default function Locations({ role }) {
  const admin = ["super_admin", "hr_admin"].includes(role);
  const box = useRef(null);
  const [spot, setSpot] = useState(null);
  const [data, setData] = useState({ items: [], office: null });
  const [message, setMessage] = useState("");
  const load = () => api("/locations").then(setData).catch((e) => setMessage(e.message));

  useEffect(() => {
    load();
    loadMaps().then(() => {
      const map = new google.maps.Map(box.current, { center: { lat: 22.5726, lng: 88.3639 }, zoom: 12 });
      const marker = new google.maps.Marker({ map });
      map.addListener("click", (e) => {
        marker.setPosition(e.latLng);
        setSpot({ latitude: e.latLng.lat(), longitude: e.latLng.lng() });
      });
      google.maps.importLibrary("places").then(({ PlaceAutocompleteElement }) => {
        const search = new PlaceAutocompleteElement();
        search.style.width = "300px";
        search.style.margin = "10px";
        search.addEventListener("gmp-select", async ({ placePrediction }) => {
          const place = placePrediction.toPlace();
          await place.fetchFields({ fields: ["location", "displayName"] });
          document.querySelector('input[name="name"]').value = place.displayName; map.setCenter(place.location);
          map.setZoom(17);
          marker.setPosition(place.location);
          setSpot({ latitude: place.location.lat(), longitude: place.location.lng() });
        });
        map.controls[google.maps.ControlPosition.TOP_LEFT].push(search);
      }).catch((e) => setMessage(e.message));
    }).catch((e) => setMessage(e.message));
  }, []);

  async function send(path, body) {
    try {
      await api(path, { method: "POST", body: JSON.stringify(body) });
      setMessage("Saved");
      load();
    } catch (e) {
      setMessage(e.message);
    }
  }

  function submit(e) {
    e.preventDefault();
    if (!spot) return setMessage("Click the location on the map first");
    send("/locations", { ...Object.fromEntries(new FormData(e.target)), ...spot });
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">{admin ? "Office location" : "Work from home"}</h1>
      <p>Office: <strong>{data.office ?? "not set"}</strong></p>
      <div ref={box} style={{ height: 360 }} />
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        {!admin && (
          <>
            <input className={input} name="start_date" type="date" aria-label="From" required />
            <input className={input} name="end_date" type="date" aria-label="To" required />
          </>
        )}
        <input className={input} name="name" minLength={3} aria-label="Place name" placeholder="Place name" required />
        <button className={button}>{admin ? "Set office for everyone" : "Request work from home"}</button>
      </form>
      {message && <p role="status" className="font-semibold text-blue-700">{message}</p>}
      <ul className="divide-y divide-slate-200">
        {data.items.map((w) => (
          <li key={w.id} className="flex flex-wrap justify-between gap-2 py-2">
            <span>{w.kind === "OFFICE" ? "Office" : w.who} · {w.name} {w.start && `· ${w.start} to ${w.end}`} · {w.status.toLowerCase()}</span>
            {w.can_decide && (
              <span className="flex gap-2">
                <button className={button} onClick={() => send(`/locations/${w.id}/decide`, { approve: true })}>Approve</button>
                <button className={button} onClick={() => send(`/locations/${w.id}/decide`, { approve: false })}>Reject</button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
