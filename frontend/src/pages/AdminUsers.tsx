import { useState, type SubmitEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useOutletContext } from "react-router-dom";
import {
  AdminRolesError,
  getRoleUsers,
  setUserRole,
  type RoleUser,
  type UserRole,
} from "../fetchMethods/adminRoles";
import { useUserStore } from "../stores/userStore";
import { supabase } from "../lib/supabase";

const roles: Record<UserRole, string> = {
  admin: "מנהל מערכת",
  moderator: "מנהל פורום",
  user: "משתמש",
  banned: "חסום",
};

const inputClass =
  "rounded border border-field bg-surface-muted px-3 py-2 text-primary focus:border-accent";
const buttonClass =
  "rounded theme-action px-4 py-2 hover:bg-action-hover disabled:opacity-50";

export default function AdminUsers() {
  const password = useOutletContext<string>();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const { data: users, isPending, error: loadError } = useQuery({
    queryKey: ["adminUsers"],
    queryFn: ({ signal }) => getRoleUsers(password, signal),
    gcTime: 0,
    retry: false,
  });

  function errorMessage(cause: unknown, fallback: string) {
    if (cause instanceof AdminRolesError) {
      if (cause.status === 401) {
        return "סיסמת הניהול שגויה. יש לנעול את אזור הניהול ולהיכנס שוב.";
      }
      if (cause.status === 503) {
        return "סיסמת הניהול טרם הוגדרה בשרת.";
      }
      if (cause.status === 404) {
        return "המשתמש לא נמצא. יש לפתוח מחדש את רשימת המשתמשים.";
      }
    }
    return fallback;
  }

  async function saveRole(event: SubmitEvent<HTMLFormElement>, user: RoleUser) {
    event.preventDefault();
    if (pending) return;
    const role = new FormData(event.currentTarget).get("role") as UserRole;
    if (role === user.role) return;

    setPending(true);
    setError("");
    setMessage("");
    try {
      await setUserRole(password, user.id, role);
      queryClient.setQueryData<RoleUser[]>(["adminUsers"], (current) =>
        current?.map((entry) =>
          entry.id === user.id ? { ...entry, role } : entry,
        ),
      );
      const { user: signedInUser, setUser } = useUserStore.getState();
      if (signedInUser?.id === user.id) {
        if (role === "banned") {
          setUser(null);
          await supabase.auth.signOut({ scope: "local" });
        } else {
          setUser({ ...signedInUser, role });
        }
      }
      setMessage(`התפקיד של ${user.name} עודכן.`);
    } catch (cause) {
      setError(errorMessage(cause, "הפעולה נכשלה. יש לנסות שוב."));
    } finally {
      setPending(false);
    }
  }

  const filter = search.trim().toLowerCase();
  const visibleUsers = loadError ? undefined : users?.filter(
    ({ name, id }) => name.toLowerCase().includes(filter) || id.includes(filter),
  );

  return (
    <section dir="rtl" className="mx-auto max-w-5xl p-4 text-primary">
      <h1 className="mb-6 text-2xl font-bold">ניהול תפקידי משתמשים</h1>

      {isPending && <p>טוען משתמשים...</p>}
      {loadError && (
        <p role="alert" className="mb-4 text-danger">
          {errorMessage(loadError, "טעינת המשתמשים נכשלה.")}
        </p>
      )}
      {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
      {message && <p role="status" className="mb-4 text-success">{message}</p>}

      {visibleUsers && (
        <>
          <label className="mb-4 block">
            <span className="mb-2 block">חיפוש לפי שם או מזהה משתמש</span>
            <input
              type="search"
              className={`${inputClass} w-full max-w-md`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <ul className="space-y-3">
            {visibleUsers.map((user) => (
              <li
                key={user.id}
                className="rounded-lg border border-line bg-content p-4"
              >
                <form
                  onSubmit={(event) => void saveRole(event, user)}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="wrap-break-word font-medium">{user.name}</p>
                    <p
                      dir="ltr"
                      className="wrap-break-word text-right text-xs text-subtle"
                    >
                      {user.id}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label={`תפקיד של ${user.name}`}
                      name="role"
                      defaultValue={user.role}
                      disabled={pending}
                      className={inputClass}
                    >
                      {Object.entries(roles).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className={buttonClass} disabled={pending}>
                      שמור
                    </button>
                  </div>
                </form>
              </li>
            ))}
          </ul>
          {visibleUsers.length === 0 && <p>לא נמצאו משתמשים.</p>}
        </>
      )}
    </section>
  );
}
