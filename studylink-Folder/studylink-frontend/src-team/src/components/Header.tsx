import React from 'react';
import './Header.css';

// src/components/Header.tsx
export default function Header() {
  return (
    <nav style={{display:"flex", gap:12}}>
      <a href="#" onClick={e=>e.preventDefault()}>Log In</a>
      <a href="#" onClick={e=>e.preventDefault()}>Create Account</a>
      <a href="#" onClick={e=>e.preventDefault()}>About Us</a>
    </nav>
  );
}
