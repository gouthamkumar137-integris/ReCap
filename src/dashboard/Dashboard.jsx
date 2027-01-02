import { useEffect, useState } from 'react';
import DashboardIcon from './components/DashboardIcon.jsx';
import useWorkspace from './hooks/useWorkspace.js';
import {
  DASHBOARD_SECTIONS,
  DEFAULT_SECTION,
  getHashForSection,
  getSectionFromHash,
} from './navigation.js';
import CheckpointsView from './views/CheckpointsView.jsx';
import CompareView from './views/CompareView.jsx';
import OverviewView from './views/OverviewView.jsx';
import ProjectsView from './views/ProjectsView.jsx';
import SettingsView from './views/SettingsView.jsx';

const SECTION_VIEWS = {
  overview: OverviewView,
  projects: ProjectsView,
  checkpoints: CheckpointsView,
  compare: CompareView,
  settings: SettingsView,
};

function readCurrentSection() {
  if (typeof window === 'undefined') {
    return DEFAULT_SECTION;
  }

  return getSectionFromHash(window.location.hash);
}

export default function Dashboard({ chromeApi } = {}) {
  const [activeSectionId, setActiveSectionId] = useState(readCurrentSection);
  const { workspace, actions } = useWorkspace(chromeApi);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const syncSectionWithHash = () => {
      setActiveSectionId(getSectionFromHash(window.location.hash));
    };

    window.addEventListener('hashchange', syncSectionWithHash);
    return () => window.removeEventListener('hashchange', syncSectionWithHash);
  }, []);

  const activeSection =
    DASHBOARD_SECTIONS.find((section) => section.id === activeSectionId) ??
    DASHBOARD_SECTIONS.find((section) => section.id === DEFAULT_SECTION);
  const ActiveView = SECTION_VIEWS[activeSection.id] ?? OverviewView;
  const badgeLabel = workspace.loading
    ? 'Loading workspace'
    : workspace.error
      ? 'Local storage unavailable'
      : 'Local storage';

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <a
          className="sidebar__brand"
          href={getHashForSection('overview')}
          aria-label="ReCap overview"
        >
          <img
            className="sidebar__logo"
            src="/branding/recap-logo.png"
            alt="ReCap"
            width="1315"
            height="402"
          />
        </a>

        <nav className="sidebar__nav" aria-label="Dashboard sections">
          <p className="sidebar__nav-label">Workspace</p>
          <ul className="nav-list">
            {DASHBOARD_SECTIONS.map((section) => {
              const isActive = section.id === activeSection.id;

              return (
                <li key={section.id}>
                  <a
                    className="nav-link"
                    href={getHashForSection(section.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <DashboardIcon name={section.id} size={18} />
                    <span>{section.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar__footer">
          <p className="sidebar__footer-title">
            <span className="status-dot" aria-hidden="true" />
            Local-first
          </p>
          <p className="sidebar__footer-copy">
            Saved only in this browser profile. No ReCap servers or trackers.
          </p>
        </div>
      </aside>

      <div className="dashboard__main">
        <div className="dashboard__inner">
          <header className="topbar">
            <div>
              <p className="topbar__eyebrow">Workspace</p>
              <h1>{activeSection.label}</h1>
              <p className="topbar__summary">{activeSection.summary}</p>
            </div>
            <span className="preview-badge">
              <span
                className={
                  workspace.error
                    ? 'status-dot status-dot--warning'
                    : 'status-dot'
                }
                aria-hidden="true"
              />
              {badgeLabel}
            </span>
          </header>

          <main className="content">
            {workspace.loading ? (
              <section className="panel empty-state" aria-live="polite">
                <p className="eyebrow">Local workspace</p>
                <h2>Loading saved data…</h2>
                <p className="empty-state__description">
                  ReCap is reading projects and checkpoints from Chrome local
                  storage.
                </p>
              </section>
            ) : (
              <>
                {workspace.error ? (
                  <p className="alert alert--error" role="alert">
                    <strong>Local storage is unavailable.</strong>{' '}
                    {workspace.error}
                  </p>
                ) : null}
                <ActiveView workspace={workspace} actions={actions} />
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
