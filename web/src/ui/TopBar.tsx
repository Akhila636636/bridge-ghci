import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { SettingsSheet } from "../features/reader/ReaderBar";
import { useWords } from "../lib/words";
import { Logo } from "./Braid";
import { Icon } from "./icons";

/** The bar on every page except the reader, which has its own. */
export function TopBar({ children }: { children?: ReactNode }) {
  const [settings, setSettings] = useState(false);
  const words = useWords();
  return (
    <>
      <header className="home-bar wide">
        <Link href="/" className="logo-link" aria-label="Bridge, home">
          <Logo />
        </Link>
        <nav aria-label="Main">{children}</nav>
        <button type="button" className="icon-button" aria-label={words("Settings")} onClick={() => setSettings(true)}>
          <Icon name="text" />
        </button>
      </header>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </>
  );
}
