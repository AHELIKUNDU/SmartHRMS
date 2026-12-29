import EmployeeHub from "./EmployeeHub.jsx";
import Orbit from "./Orbit.jsx";

export default function Shell({ user }) {
  return ["super_admin", "hr_admin"].includes(user.role) ? <Orbit user={user} /> : <EmployeeHub user={user} />;
}
