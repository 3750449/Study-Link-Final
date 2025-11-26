// src/components/Grid.tsx
import type { Note } from "../api";
import Tile from "./Tile";
import "./Grid.css";

type Props = {
  notes: Note[];
  onDelete: (n: Note) => void;
  onQuickEdit: (n: Note, patch: Partial<Pick<Note, "title"|"course"|"content">>) => void;
};

export default function Grid({ notes, onDelete, onQuickEdit }: Props) {
  if (!notes.length) return <div className="grid-empty">No notes yet.</div>;

  return (
    <div className="grid">
      {notes.map((n) => (
        <Tile
          key={n.id}
          note={n}
          onDelete={() => onDelete(n)}
          onQuickEdit={(patch) => onQuickEdit(n, patch)}
        />
      ))}
    </div>
  );
}
