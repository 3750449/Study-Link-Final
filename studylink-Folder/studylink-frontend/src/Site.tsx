// src/Site.tsx
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import App from "./App";
import AuthForm from "./components/AuthForm";

function LoginPage() {
  return (
    <div className="container" style={{ padding: 20 }}>
      <h1 className="mb-3">Log In</h1>
      <AuthForm />
      <div className="mt-3">
        <Link to="/notes" className="btn btn-link">← Back to Notes</Link>
      </div>
    </div>
  );
}

function AboutPage() {
  return (
    <div className="container" style={{ padding: 20 }}>
      <h1 className="mb-3">About StudyLink</h1>
      <p>StudyLink helps you create, search, and manage class notes.</p>
      <div className="mt-3">
        <Link to="/notes" className="btn btn-link">Go to Notes →</Link>
      </div>
    </div>
  );
}

export default function Site() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/notes" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/notes" element={<App />} />      {/* your original app */}
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<Navigate to="/notes" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
