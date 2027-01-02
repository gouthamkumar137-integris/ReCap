import EmptyState from '../components/EmptyState.jsx';
import { formatTimestamp, pluralize, truncateText } from '../../lib/format.js';

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Capture',
    description:
      'Open a ChatGPT conversation, click the ReCap icon, and choose Capture Conversation. Only visible user and assistant messages are read.',
  },
  {
    number: '02',
    title: 'Review',
    description:
      'ReCap builds a deterministic local draft. Review and edit its summary, requirements, constraints, decisions, tasks, and open questions, then save it to a project.',
  },
  {
    number: '03',
    title: 'Continue',
    description:
      'Open a saved checkpoint and generate a copy-ready continuation prompt for your next conversation.',
  },
];

export default function OverviewView({ workspace, actions }) {
  const projects = workspace?.projects ?? [];
  const checkpoints = workspace?.checkpoints ?? [];
  const recentCheckpoints = [...checkpoints]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, 3);
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));

  return (
    <div className="view">
      <section className="panel overview-hero">
        <div>
          <p className="eyebrow">Getting started</p>
          <h2>Keep the thread, not just the transcript.</h2>
          <p>
            Capture a ChatGPT conversation, turn it into a structured checkpoint
            stored only in this browser, and continue your work in a new chat.
          </p>
        </div>
        <div className="overview-stats" aria-label="Workspace summary">
          <div className="stat">
            <span className="stat__value">{projects.length}</span>
            <span className="stat__label">
              {pluralize(projects.length, 'project')}
            </span>
          </div>
          <div className="stat">
            <span className="stat__value">{checkpoints.length}</span>
            <span className="stat__label">
              {pluralize(checkpoints.length, 'checkpoint')}
            </span>
          </div>
          <div className="stat">
            <span className="stat__value">
              {workspace?.pendingDraft ? '1' : '0'}
            </span>
            <span className="stat__label">draft awaiting review</span>
          </div>
        </div>
      </section>

      <ol className="workflow-grid" aria-label="How ReCap works">
        {WORKFLOW_STEPS.map((step) => (
          <li className="panel workflow-step" key={step.number}>
            <span className="workflow-step__number" aria-hidden="true">
              {step.number}
            </span>
            <h3>{step.title}</h3>
            <p>{step.description}</p>
            <span className="workflow-step__state workflow-step__state--ready">
              Available now
            </span>
          </li>
        ))}
      </ol>

      {recentCheckpoints.length > 0 ? (
        <section className="panel recent-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Recent checkpoints</p>
              <h2>Pick up where you left off</h2>
            </div>
            <a className="button button--secondary button--inline" href="#/checkpoints">
              View all checkpoints
            </a>
          </div>
          <ul className="recent-list">
            {recentCheckpoints.map((checkpoint) => (
              <li key={checkpoint.id} className="recent-item">
                <div>
                  <p className="recent-item__title">{checkpoint.title}</p>
                  <p className="recent-item__meta">
                    {projectNames.get(checkpoint.projectId) ?? 'Unknown project'}{' '}
                    · Updated {formatTimestamp(checkpoint.updatedAt)}
                  </p>
                  {checkpoint.summary ? (
                    <p className="recent-item__summary">
                      {truncateText(checkpoint.summary, 180)}
                    </p>
                  ) : null}
                </div>
                <a
                  className="button button--secondary button--inline"
                  href="#/checkpoints"
                >
                  Open
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState
          icon="checkpoints"
          eyebrow="Current state"
          title="No checkpoints yet"
          description="Capture a conversation from the ReCap popup on ChatGPT, or create a checkpoint manually from the Checkpoints section."
          footnote="Nothing is saved as a checkpoint until you review and confirm it."
        />
      )}

      {workspace?.pendingDraft ? (
        <p className="inline-hint">
          <span className="status-dot status-dot--warning" aria-hidden="true" />
          A captured draft is waiting for review.{' '}
          <a href="#/checkpoints">Open Checkpoints to review it</a>.
        </p>
      ) : null}
    </div>
  );
}
