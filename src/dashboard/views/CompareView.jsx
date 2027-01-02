import EmptyState from '../components/EmptyState.jsx';

export default function CompareView() {
  return (
    <div className="view">
      <EmptyState
        icon="compare"
        eyebrow="Compare"
        title="Checkpoint comparison is planned"
        description="Once comparison is implemented, ReCap will show what was added, completed, or left unresolved between two checkpoints in the same project. Capture, review, saving, editing, and continuation prompts are available now in the other sections."
        footnote="Side-by-side checkpoint comparison is not implemented in this milestone."
      />
    </div>
  );
}
