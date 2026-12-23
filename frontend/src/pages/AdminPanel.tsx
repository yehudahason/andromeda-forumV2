import { Link } from "react-router-dom";

const adminLinks = [
  { to: "/admin/articles", label: "ניהול מאמרים" },
  { to: "/admin/users", label: "ניהול תפקידי משתמשים" },
];

export default function AdminPanel() {
  return (
    <section dir="rtl" className="mx-auto max-w-5xl p-4 text-primary">
      <h1 className="mb-6 text-2xl font-bold">אזור הניהול</h1>
      <ul className="grid max-w-xl gap-3 sm:grid-cols-2">
        {adminLinks.map(({ to, label }) => (
          <li key={to}>
            <Link
              to={to}
              className="block rounded-lg border border-line bg-content p-4 font-medium hover:bg-surface-hover hover:text-accent"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
