"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import "./welcome.css";

/** One butterfly: two flapping wings and a body. Colours are passed in. */
function Butterfly({ size, top, bottom, delay = 0 }: { size: number; top: string; bottom: string; delay?: number }) {
  const wing = (
    <g className="wing" style={{ animationDelay: `${delay}s` }}>
      <path d="M30 25 C37 4 58 1 56 17 C55 27 42 30 30 27 Z" fill={top} />
      <path d="M30 27 C42 30 52 37 46 46 C40 51 32 41 30 30 Z" fill={bottom} />
      <circle cx="41" cy="22" r="2.4" fill="#fffdfb" stroke="#cdb7bd" strokeWidth=".5" />
      <circle cx="40.4" cy="21.3" r=".8" fill="#fff" />
    </g>
  );
  return (
    <svg viewBox="0 0 60 50" width={size} height={(size * 50) / 60} aria-hidden="true">
      {wing}
      <g transform="translate(60 0) scale(-1 1)">{wing}</g>
      <ellipse cx="30" cy="27" rx="1.8" ry="9" fill="#4b3b36" />
      <path d="M29 19 C27 12 24 10 22 9 M31 19 C33 12 36 10 38 9" stroke="#4b3b36" strokeWidth="1" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function WelcomeIntro({ name }: { name: string }) {
  const pathname = usePathname();
  const [show, setShow] = useState(true);

  const dismiss = () => {
    try { sessionStorage.setItem("welcome-seen", "1"); } catch { /* private mode: fine */ }
    setShow(false);
  };

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem("welcome-seen") === "1"; } catch { /* ignore */ }
    // Already seen (or not the home page): hide right away. Otherwise hide after the animation.
    // Both go through a timer so state is never set directly inside the effect.
    const delay = pathname !== "/" || seen ? 0 : 4700;
    const t = setTimeout(() => {
      if (delay > 0) { try { sessionStorage.setItem("welcome-seen", "1"); } catch { /* ignore */ } }
      setShow(false);
    }, delay);
    return () => clearTimeout(t);
  }, [pathname]);

  if (!show || pathname !== "/") return null;

  return (
    <div className="welcome" role="presentation" onClick={dismiss}>
      <div className="welcome-inner">
        <p className="hand welcome-hello">Welcome to</p>
        <p className="welcome-name font-display">{name}</p>
        <p className="welcome-line">Handcrafted, one at a time</p>
      </div>

      <span className="bf bf-a"><Butterfly size={64} top="#f7b6c8" bottom="#ea8fab" /></span>
      <span className="bf bf-b"><Butterfly size={48} top="#f9cdd8" bottom="#f1a3b8" delay={0.1} /></span>
      <span className="bf bf-c"><Butterfly size={56} top="#f4a9bd" bottom="#d96f8f" delay={0.05} /></span>
      <span className="bf bf-a" style={{ animationDelay: "0.5s", marginTop: "-14vh" }}><Butterfly size={34} top="#fbd9e0" bottom="#f3b2c4" delay={0.15} /></span>
      <span className="bf bf-b" style={{ animationDelay: "0.8s", marginTop: "12vh" }}><Butterfly size={40} top="#e98aa6" bottom="#b84b6b" /></span>

      <button type="button" className="welcome-skip" onClick={dismiss}>Skip</button>
    </div>
  );
}