import "./Grid.css";
import Tile from "./Tile";
import type { Note } from "../api";

type Props = {
  notes: Note[];
  onDelete: (n: Note) => void;
  onQuickEdit: (n: Note, patch: Partial<Pick<Note, "title" | "course" | "content">>) => void;
};

export default function Grid({ notes, onDelete, onQuickEdit }: Props) {
  if (!notes.length) return <p className="text-muted">No notes match.</p>;
  return (
    <div className="grid">
      {notes.map((n) => (
        <Tile key={n.id} note={n} onDelete={() => onDelete(n)} onQuickEdit={(patch) => onQuickEdit(n, patch)} />
      ))}
    </div>
  );
}
