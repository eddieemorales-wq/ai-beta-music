"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="page error-box">
      <header className="page-head">
        <h1>The shell hit a problem</h1>
        <p>The page failed to render. Your sample player can be opened again.</p>
      </header>
      <button type="button" className="btn" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
