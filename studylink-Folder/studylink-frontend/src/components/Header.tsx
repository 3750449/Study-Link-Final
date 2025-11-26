// src/components/Header.tsx
import { NavLink } from "react-router-dom";
import "./Header.css";

export default function Header() {
  return (
    <nav className="top-nav" style={{ display: "flex", gap: 12 }}>
      <NavLink
        to="/login"
        className={({ isActive }: { isActive: boolean }) => (isActive ? "fw-bold" : "")}
      >
        Log In
      </NavLink>
      <NavLink
        to="/notes"
        className={({ isActive }: { isActive: boolean }) => (isActive ? "fw-bold" : "")}
      >
        Notes
      </NavLink>
      <NavLink
        to="/about"
        className={({ isActive }: { isActive: boolean }) => (isActive ? "fw-bold" : "")}
      >
        About Us
      </NavLink>
    </nav>
  );
}
