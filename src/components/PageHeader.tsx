import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "./Icons";

/** Top bar for inner pages: round back button, centred title, optional right slot. */
export default function PageHeader({ title, sub, onBack, right, close }: { title?: string; sub?: string; onBack?: () => void; right?: ReactNode; close?: boolean }) {
  const navigate = useNavigate();
  return (
    <header className="pagehead">
      <button className="round" aria-label={close ? "Close" : "Back"} onClick={onBack ?? (() => navigate("/"))}>
        <Icon name={close ? "close" : "back"} size={20} />
      </button>
      <div className="pagehead-title">
        {title && <strong>{title}</strong>}
        {sub && <span>{sub}</span>}
      </div>
      <div className="pagehead-right">{right}</div>
    </header>
  );
}
