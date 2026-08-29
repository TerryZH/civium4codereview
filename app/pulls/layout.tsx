import Link from 'next/link';
import SessionBadge from './session-badge';

export default function PullsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="demo-shell">
      <div className="demo-ribbon">
        <strong>Civium demo</strong>
        <span>Preview of the future GitHub extension experience</span>
      </div>
      <header className="demo-header">
        <Link className="brand demo-brand" href="/" prefetch={false}>
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>Civium</span>
        </Link>
        <nav className="header-links" aria-label="Demo navigation">
          <Link href="/" prefetch={false}>About this demo</Link>
        </nav>
      </header>
      <div className="repo-bar">
        <div className="repo-name"><span aria-hidden="true">▣</span><strong>civium</strong><b>/</b><strong>code-review-demo</strong><em>Demo fixture</em></div>
        <SessionBadge />
      </div>
      <nav className="repo-tabs" aria-label="Repository">
        <span>⌁ Code</span>
        <span>◉ Issues</span>
        <Link className="active" href="/pulls" prefetch={false}>⑂ Pull requests <b>3</b></Link>
        <span>◌ Actions</span>
      </nav>
      {children}
    </div>
  );
}
