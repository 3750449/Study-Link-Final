// src/api.ts

export type Health = { ok: boolean; service?: string; version?: string; time?: string };

export type Note = {
  id: number;
  title: string;
  course: string;
  content: string;
  createdAt?: string;
  updatedAt?: string;
  edits?: number;
};

export type User = { id: number; email: string; name?: string | null };
export type AuthSuccess = User;

// ---------- base URL + fetch wrapper (keeps your style) ----------
const API_BASE =
  ((typeof import.meta !== "undefined" ? (import.meta as any).env?.VITE_API_BASE : "") || "")
    .replace(/\/+$/, ""); // trim trailing slash

function u(path: string) {
  const p = path.startsWith("/api/") ? path : `/api${path}`;
  return `${API_BASE}${p}`;
}

async function req(path: string, init?: RequestInit) {
  return fetch(u(path), {
    credentials: "include", // send/receive cookies for auth
    ...init,
  });
}

// ---------- your original JSON helper ----------
async function j<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let details = "";
    try {
      const asJson = await res.clone().json().catch(() => null);
      const asText = await res.clone().text().catch(() => "");
      details =
        ((asJson as any)?.error ||
          (asJson as any)?.message ||
          asText ||
          res.statusText);
    } catch {
      details = res.statusText;
    }
    throw new Error(`${res.status} ${res.statusText}: ${details}`);
  }
  return res.json();
}

// ---------------- Health ----------------
export async function health(): Promise<Health> {
  return j(await req("/api/health"));
}

// ---------------- Notes -----------------
export async function listNotes(course?: string): Promise<Note[]> {
  const q = course && course !== "ALL" ? `?course=${encodeURIComponent(course)}` : "";
  return j(await req(`/api/notes${q}`));
}

export async function createNote(body: Omit<Note, "id">): Promise<Note> {
  return j(
    await req("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  );
}

export async function updateNote(
  id: number,
  patch: Partial<Pick<Note, "title" | "course" | "content">>
): Promise<Note> {
  // Try PUT (your original), fall back to PATCH if server requires it.
  let res = await req(`/api/notes/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (res.status === 405) {
    res = await req(`/api/notes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  }
  return j(res);
}

export async function removeNote(id: number): Promise<void> {
  await j(await req(`/api/notes/${id}`, { method: "DELETE" }));
}

// ---------------- Auth (new) ------------
export async function register(opts: {
  name?: string;
  email: string;
  password: string;
}): Promise<AuthSuccess> {
  return j(
    await req("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    })
  );
}

export async function login(opts: {
  email: string;
  password: string;
}): Promise<AuthSuccess> {
  return j(
    await req("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    })
  );
}

export async function me(): Promise<User> {
  return j(await req("/api/auth/me"));
}

export async function logout(): Promise<{ ok: true }> {
  return j(
    await req("/api/auth/logout", {
      method: "POST",
    })
  );
}
