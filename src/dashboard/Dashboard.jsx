export default function Dashboard() {
  return (
    <main className="dashboard">
      <header className="dashboard__header">
        <div className="dashboard__brand">
          <span className="brand-mark brand-mark--large" aria-hidden="true">
            R
          </span>
          <div>
            <p className="dashboard__name">ReCap</p>
            <p className="dashboard__tagline">AI Conversation Continuity</p>
          </div>
        </div>
        <span className="dashboard__phase">Milestone 1 · Foundation</span>
      </header>

      <section className="dashboard__hero" aria-labelledby="dashboard-title">
        <p className="eyebrow">Project dashboard</p>
        <h1 id="dashboard-title">Never lose your progress.</h1>
        <p className="dashboard__copy">
          ReCap will keep structured checkpoints of your AI-assisted work so a
          new conversation can continue where the last one stopped.
        </p>
        <p className="dashboard__note">
          This is the foundation shell. Checkpoints, project memory and
          continuation prompts are not implemented yet.
        </p>
      </section>
    </main>
  );
}
