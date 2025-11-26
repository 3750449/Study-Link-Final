import "./Tile.css";
import type { Note } from "../api";
import { useState } from "react";

type Props = {
  note: Note;
  onDelete: () => void;
  onQuickEdit: (patch: Partial<Pick<Note, "title" | "course" | "content">>) => void;
};

export default function Tile({ note, onDelete, onQuickEdit }: Props) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [course, setCourse] = useState(note.course);

  return (
    <div className="tile">
      <div className="tile-header d-flex justify-content-between">
        <span className="tile-topic">Course: {note.course}</span>
        <span className="tile-age">{note.updatedAt?.slice(0,10) ?? ""}</span>
      </div>

      {editing ? (
        <>
          <input className="form-control mb-2" value={title} onChange={e=>setTitle(e.target.value)} />
          <input className="form-control mb-2" value={course} onChange={e=>setCourse(e.target.value)} />
          <div className="d-flex gap-2">
            <button className="btn btn-sm btn-primary"
              onClick={() => { onQuickEdit({ title, course }); setEditing(false); }}>
              Save
            </button>
            <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          <h3 className="tile-title">{note.title}</h3>
          <p className="tile-content">{note.content}</p>
          <div className="d-flex gap-2">
            <button className="btn btn-sm btn-outline-primary" onClick={() => setEditing(true)}>Quick Edit</button>
            <button className="btn btn-sm btn-outline-danger" onClick={onDelete}>Delete</button>
          </div>
        </>
      )}
    </div>
  );
}
