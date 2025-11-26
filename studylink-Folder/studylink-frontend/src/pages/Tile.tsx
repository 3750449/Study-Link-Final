// src/components/Tile.tsx
import { useState } from "react";
import type { Note } from "../api";
import "./Tile.css";

type Props = {
  note: Note;
  onDelete: () => void;
  onQuickEdit: (patch: Partial<Pick<Note, "title"|"course"|"content">>) => void;
};

export default function Tile({ note, onDelete, onQuickEdit }: Props) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [course, setCourse] = useState(note.course);
  const [content, setContent] = useState(note.content);

  function save() {
    onQuickEdit({ title, course, content });
    setEditing(false);
  }

  return (
    <div className="tile">
      {editing ? (
        <div>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
          <input value={course} onChange={(e) => setCourse(e.target.value)} />
          <textarea value={content} onChange={(e) => setContent(e.target.value)} />
          <div className="tile-footer">
            <button onClick={save}>Save</button>
            <button onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div>
          <div className="tile-header">
            <span className="tile-topic">{note.course}</span>
            {note.updatedAt && (
              <span className="tile-age">
                {new Date(note.updatedAt).toLocaleString()}
              </span>
            )}
          </div>
          <h3 className="tile-title">{note.title}</h3>
          <p className="tile-content">{note.content}</p>
          <div className="tile-footer">
            <button onClick={() => setEditing(true)}>Edit</button>
            <button onClick={onDelete}>Delete</button>
          </div>
        </div>
      )}
    </div>
  );
}
