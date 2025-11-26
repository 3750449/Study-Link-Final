// FILE: src/App.tsx 
import "bootstrap/dist/css/bootstrap.min.css";
import "./App.css";

import { useEffect, useMemo, useState } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";

import {
  health as apiHealth,
  listNotes,
  createNote,
  updateNote,
  removeNote,
  type Note,
  type Health,
} from "./api";

import Grid from "./components/Grid";
import Header from "./components/Header";
import SearchBar from "./components/SearchBar";
import AuthForm from "./components/AuthForm";
import AboutUs from "./pages/AboutUs.tsx";
import FileActions from "./components/FileActions";
import MyUploads from "./components/MyUploads"; // keep this import

export default function App() {
  const navigate = useNavigate();

  const [health, setHealth] = useState<Health | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCourse, setActiveCourse] = useState<string | "ALL">("ALL");
  const [q, setQ] = useState("");

  const [newTitle, setNewTitle] = useState("");
  const [newCourse, setNewCourse] = useState("");
  const [newContent, setNewContent] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [h, ns] = await Promise.all([apiHealth(), listNotes()]);
        setHealth(h);
        setNotes(ns);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const courses = useMemo(() => {
    const s = new Set(notes.map((n) => n.course));
    return ["ALL", ...Array.from(s).sort((a, b) => a.localeCompare(b))];
  }, [notes]);

  const filtered = useMemo(() => {
    const hay = (s: string) => s.toLowerCase();
    const qq = hay(q);
    return notes
      .filter((n) => (activeCourse === "ALL" ? true : n.course === activeCourse))
      .filter(
        (n) =>
          !qq ||
          hay(n.title).includes(qq) ||
          hay(n.course).includes(qq) ||
          hay(n.content).includes(qq)
      )
      .sort((a, b) => b.id - a.id);
  }, [notes, activeCourse, q]);

  async function onCreate() {
    if (!newTitle || !newCourse || !newContent) return;
    const created = await createNote({ title: newTitle, course: newCourse, content: newContent });
    setNotes((prev) => [created, ...prev]);
    setNewTitle("");
    setNewCourse("");
    setNewContent("");
    setActiveCourse("ALL");
  }

  async function onDelete(n: Note) {
    await removeNote(n.id);
    setNotes((prev) => prev.filter((x) => x.id !== n.id));
  }

  async function onQuickEdit(n: Note, patch: Partial<Pick<Note, "title" | "course" | "content">>) {
    const updated = await updateNote(n.id, patch);
    setNotes((prev) => prev.map((x) => (x.id === n.id ? updated : x)));
  }

  return (
    <div className="page">
      <header className="site-header">
        <div className="container d-flex align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2">
            <h1 className="m-0">StudyLink</h1>
            <Header />
          </div>
          {health && <small className="text-muted">…</small>}
        </div>
      </header>

      <main className="container" style={{ paddingTop: 20, paddingBottom: 20 }}>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />

          <Route
            path="/login"
            element={
              <div className="d-flex flex-column gap-4">
                <AuthForm />
                <MyUploads
                  onViewFile={() => {
                    navigate("/notes");
                  }}
                  onClassClick={(classId: number | string) => {
                    setActiveCourse(String(classId));
                    setQ("");
                    navigate("/notes");
                  }}
                />
              </div>
            }
          />

          <Route
            path="/notes"
            element={
              loading ? (
                <div style={{ padding: 20 }}>Loading…</div>
              ) : (
                <>
                  <SearchBar
                    value={q}
                    onChange={setQ}
                    courses={courses}
                    active={activeCourse}
                    onPick={setActiveCourse}
                  />

                  <FileActions />

                  <div className="mb-3 d-flex gap-2">
                    <input className="form-control" placeholder="Title" value={newTitle} onChange={e => setNewTitle(e.target.value)} />
                    <input className="form-control" placeholder="Course" value={newCourse} onChange={e => setNewCourse(e.target.value)} />
                    <input className="form-control" placeholder="Content" value={newContent} onChange={e => setNewContent(e.target.value)} />
                    <button className="btn btn-primary" onClick={onCreate}>Create</button>
                  </div>

                  <Grid notes={filtered} onDelete={onDelete} onQuickEdit={onQuickEdit} />
                </>
              )
            }
          />

          <Route path="/about" element={<AboutUs />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <div className="container">
          <small>© {new Date().getFullYear()} StudyLink</small>
        </div>
      </footer>
    </div>
  );
}
