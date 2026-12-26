import { api } from "../lib/api";

export function UnlockForm({
  unlock,
  notify,
}: {
  unlock: () => void;
  notify: (message: string) => void;
}) {
  return (
    <form
      className="loginForm"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("login", {
            password: new FormData(e.currentTarget).get("password"),
          });
          unlock();
        } catch {
          notify("Sign-in failed");
        }
      }}
    >
      <h2>Unlock display</h2>
      <input
        type="password"
        name="password"
        placeholder="Display password"
        required
      />
      <button>Unlock</button>
    </form>
  );
}
