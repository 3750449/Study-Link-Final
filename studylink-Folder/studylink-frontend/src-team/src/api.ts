// src/api.ts
export type Health = { ok: boolean; service?: string; version?: string };
export type Note = {
  id: number;
  title: string;
  course: string;
  content: string;
  createdAt?: string;
  updatedAt?: string;
  edits?: number;
};

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status} ${res.statusText}: ${msg}`);
  }
  return res.json();
}

export async function health(): Promise<Health> {
  return j(await fetch('/api/health'));
}

export async function listNotes(course?: string): Promise<Note[]> {
  const q = course && course !== 'ALL' ? `?course=${encodeURIComponent(course)}` : '';
  return j(await fetch(`/api/notes${q}`));
}

export async function createNote(body: Omit<Note, 'id'>): Promise<Note> {
  return j(
    await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  );
}

export async function updateNote(
  id: number,
  patch: Partial<Pick<Note, 'title' | 'course' | 'content'>>
): Promise<Note> {
  return j(
    await fetch(`/api/notes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
  );
}

export async function removeNote(id: number): Promise<void> {
  await j(await fetch(`/api/notes/${id}`, { method: 'DELETE' }));
}
