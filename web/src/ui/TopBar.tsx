import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { SettingsSheet } from "../features/reader/ReaderBar";
import { ProfileSheet } from "../features/profile/ProfileSheet";
import { openTour } from "../features/tour/Tour";
import { useWords } from "../lib/words";
import { Logo } from "./Braid";
import { Icon } from "./icons";
import { LanguagePick } from "./LanguagePick";

/** The site header on every page except the reader, which has its own. */
export function TopBar({ children }: { children?: ReactNode }) {
  const [settings, setSettings] = useState(false);
  const [me, setMe] = useState(false);
  const words = useWords();
  return (
    <>
      <header className="site-bar">
        <div className="site-bar-in">
          <Link href="/" className="logo-link" aria-label="Bridge, home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="site-nav">
            <Link href="/#chapters">Chapters</Link>
            <Link href="/add">Add a chapter</Link>
            <Link href="/teacher">Teacher's desk</Link>
            <Link href="/words">My words</Link>
            {children}
          </nav>
          <div className="site-tools">
            <LanguagePick compact id="top-language" />
            <button type="button" className="link" onClick={openTour}>
              Tour
            </button>
            <button type="button" className="link" onClick={() => setMe(true)}>
              About me
            </button>
            <button type="button" className="icon-button" aria-label={words("Settings")} onClick={() => setSettings(true)}>
              <Icon name="text" />
            </button>
          </div>
        </div>
      </header>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
      <ProfileSheet open={me} onClose={() => setMe(false)} />
    </>
  );
}
