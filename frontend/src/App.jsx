import ColourPicker from "./ColourPicker.jsx";
import Festival from "./Festival.jsx";
import "./autoTheme.js";
import Announcements from "./Announcements.jsx";
import Shell from "./Shell.jsx";
import ForgotPassword from "./ForgotPassword.jsx";
import Profile from "./Profile.jsx";
import Insights from "./Insights.jsx";
import JobRoles from "./JobRoles.jsx";
import Users from "./Users.jsx";
import { useEffect, useState } from "react";
import Analytics from "./Analytics.jsx";
import Attendance from "./Attendance.jsx";
import Dashboard from "./Dashboard.jsx";
import Departments from "./Departments.jsx";
import Employees from "./Employees.jsx";
import Leave from "./Leave.jsx";
import Locations from "./Locations.jsx";
import Requests from "./Requests.jsx";
import { api } from "./services/api";

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("dashboard");
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");

  const loadUser = () => api("/auth/me").then(setUser).catch((e) => setError(e.message));

  useEffect(() => {
    if (sessionStorage.getItem("token")) loadUser();
  }, []);

  async function login(e) {
    e.preventDefault();
    setError("");
    try {
      const body = new URLSearchParams(new FormData(e.target));
      const data = await api("/auth/login", { method: "POST", body });
      sessionStorage.setItem("token", data.access_token);
      await loadUser();
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    sessionStorage.removeItem("token");
    setUser(null);
    setPage("dashboard");
  }

  const input = "w-full rounded border border-slate-300 px-3 py-2";

  if (!user)
    return (
      <>
      <form onSubmit={login} className="mx-auto max-w-sm space-y-3 p-6">
        <h1 className="text-2xl font-semibold">Log in to SmartHRMS</h1>
        <input className={input} name="username" type="email" aria-label="Email" placeholder="Email" required />
        <input className={input} name="password" type="password" aria-label="Password" placeholder="Password" required />
        <button className="w-full rounded bg-blue-700 py-2 text-white">Log in</button>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </form>
      <ForgotPassword />
      </>
    );

  const canEdit = ["super_admin", "hr_admin"].includes(user.role);
  const pages = user.role === "employee"
    ? ["dashboard", "requests", "leave", "location"]
    : ["dashboard", "requests", "leave", "location", "analytics", "departments", "employees"];

  return (
    <>
      <header className="flex justify-between border-b p-4">
        <span>{user.email} ({user.role.replace("_", " ")})</span>
        <button onClick={logout} className="text-blue-700">Log out</button>
      </header>
      <ColourPicker />
      <Festival />
      <Shell user={user} />
      {["super_admin", "hr_admin"].includes(user.role) && <Announcements />}
      <Profile />
      {["super_admin", "hr_admin"].includes(user.role) && <JobRoles />}
      {user.role !== "employee" && <Insights />}
      {user.role === "super_admin" && <Users />}
      <nav className="flex gap-4 px-4 pt-3 capitalize text-blue-700">
        {pages.map((p) => (
          <button key={p} onClick={() => setPage(p)} className={page === p ? "font-semibold underline" : ""}>{p}</button>
        ))}
      </nav>
      {page === "dashboard" && (
        <>
          <Dashboard key={version} role={user.role} />
          {["employee", "manager"].includes(user.role) && <Attendance onChange={() => setVersion((v) => v + 1)} />}
        </>
      )}
      {page === "requests" && <Requests role={user.role} />}
      {page === "leave" && <Leave role={user.role} />}
      {page === "location" && <Locations role={user.role} />}
      {page === "analytics" && <Analytics />}
      {page === "departments" && <Departments canEdit={canEdit} />}
      {page === "employees" && <Employees canEdit={canEdit} />}
    </>
  );
}