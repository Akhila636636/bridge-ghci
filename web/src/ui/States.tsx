import { Link } from "wouter";
import { Braid } from "./Braid";

export function Loading({ what }: { what: string }) {
  return (
    <main id="main" className="loading" aria-busy="true">
      <Braid spans={[{ support: 3 }, { support: 3 }, { support: 3 }]} />
      <p role="status">{what}</p>
    </main>
  );
}

export function Failed({ message, onRetry, heading = "That did not open" }: { message: string; onRetry?: () => void; heading?: string }) {
  return (
    <main id="main" className="loading">
      <h1>{heading}</h1>
      <p role="alert">{message}</p>
      <div className="row">
        {onRetry && (
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        )}
        <Link href="/" className="button quiet">
          All chapters
        </Link>
      </div>
    </main>
  );
}
