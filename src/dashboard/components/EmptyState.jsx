import DashboardIcon from './DashboardIcon.jsx';

export default function EmptyState({
  icon,
  eyebrow,
  title,
  description,
  footnote,
}) {
  return (
    <section className="panel empty-state">
      <div className="empty-state__icon" aria-hidden="true">
        <DashboardIcon name={icon} size={24} />
      </div>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p className="empty-state__description">{description}</p>
      {footnote ? (
        <p className="empty-state__footnote">
          <span
            className="status-dot status-dot--warning"
            aria-hidden="true"
          />
          {footnote}
        </p>
      ) : null}
    </section>
  );
}
