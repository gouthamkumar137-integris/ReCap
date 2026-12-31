export default function Popup() {
  return (
    <main className="popup">
      <header className="popup__header">
        <span className="brand-mark" aria-hidden="true">
          R
        </span>
        <div>
          <h1>ReCap</h1>
          <p className="popup__tagline">AI Conversation Continuity</p>
        </div>
      </header>

      <section className="popup__card" aria-labelledby="popup-card-title">
        <p className="eyebrow">Milestone 1</p>
        <h2 id="popup-card-title">Project foundation</h2>
        <p>
          The popup entry point is in place. Conversation capture and project
          memory arrive in later milestones.
        </p>
      </section>

      <footer className="popup__footer">
        <span className="status-dot" aria-hidden="true" />
        Local-first foundation
      </footer>
    </main>
  );
}
