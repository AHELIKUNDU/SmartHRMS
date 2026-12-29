import { useEffect, useState } from "react";

const FESTIVALS = {
  "2027-01-01": "Happy New Year",
  "2027-01-26": "Happy Republic Day",
  "2027-03-10": "Eid Mubarak",
  "2027-03-23": "Happy Holi",
  "2027-03-26": "Wishing you a peaceful Good Friday",
  "2027-04-15": "Happy Ram Navami",
  "2027-04-19": "Happy Mahavir Jayanti",
  "2027-05-17": "Eid al-Adha Mubarak",
  "2027-05-20": "Happy Buddha Purnima",
  "2027-08-15": "Happy Independence Day and Eid Milad-un-Nabi",
  "2027-08-25": "Happy Janmashtami",
  "2027-10-02": "Happy Gandhi Jayanti",
  "2027-10-06": "Happy Durga Puja (Saptami)",
  "2027-10-07": "Happy Durga Puja (Ashtami)",
  "2027-10-08": "Happy Durga Puja (Navami)",
  "2027-10-09": "Happy Dussehra, Shubho Bijoya",
  "2027-10-29": "Happy Diwali",
  "2027-11-14": "Happy Guru Nanak Jayanti",
  "2027-12-25": "Merry Christmas",
};

const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function Festival() {
  const [today, setToday] = useState(dateKey(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setToday(dateKey(new Date())), 60000);
    return () => clearInterval(timer);
  }, []);
  const test = new URLSearchParams(window.location.search).get("festival");
  const wish = FESTIVALS[test || today];
  if (!wish) return null;
  return (
    <div role="status" className="mx-auto mt-4 max-w-4xl rounded-2xl bg-amber-600 p-5 text-center text-white shadow">
      <p className="text-2xl font-bold">{wish}!</p>
      <p>Warm wishes to you and your family.</p>
    </div>
  );
}