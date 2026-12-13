import { Link } from "react-router-dom";
import ThemeToggle from "../components/ThemeToggle";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col p-4">
      <div className="self-end">
        <ThemeToggle />
      </div>
      <div className="mx-auto mt-8 w-full max-w-md rounded-2xl border border-line bg-content p-6 text-center">
        <h1 className="mb-3 text-3xl font-semibold">404</h1>
        <p className="mb-4 text-muted">Page not found.</p>

        <Link className="text-accent hover:underline" to="/">Go Home</Link>
      </div>
    </main>
  );
}
