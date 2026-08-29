import Link from 'next/link';

export default function Home() {
  return (
    <main className="landing-shell">
      <nav className="landing-nav" aria-label="Primary navigation">
        <Link className="brand" href="/" prefetch={false}>
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>Civium</span>
        </Link>
        <span className="preview-badge">Demo preview</span>
      </nav>

      <section className="landing-content">
        <div className="eyebrow"><span /> Systems for Code Review</div>
        <h1>Your reviews, prepared.<br />Your judgment, preserved.</h1>
        <p className="landing-lede">
          This website is a demonstration of Civium Systems for Code Review.
        </p>
        <p className="landing-copy">
          It previews how GitHub Pull Requests are intended to look and behave
          after a future Civium extension is installed on the real GitHub site.
        </p>
        <div className="landing-actions">
          <Link className="primary-button" href="/pulls" prefetch={false}>
            Enter demo <span aria-hidden="true">→</span>
          </Link>
          <span>No sign-up · No extension required</span>
        </div>
      </section>

      <aside className="landing-preview" aria-label="Preview of a Civium review finding">
        <div className="preview-window-bar">
          <span className="window-dots" aria-hidden="true"><i /><i /><i /></span>
          <span>Files changed</span>
          <span className="window-state">Preview</span>
        </div>
        <div className="code-preview">
          <div className="code-line"><span>37</span><code><b>+</b> const user_id = getUser();</code></div>
          <div className="finding-preview">
            <div className="finding-preview-head">
              <span className="mini-mark">C</span>
              <strong>Civium draft</strong>
              <span>just now</span>
            </div>
            <p>Variable <code>user_id</code> uses snake_case.</p>
            <div className="finding-preview-note">
              <small>DEMO NOTE</small>
              <span>Nothing is published until you approve it.</span>
            </div>
          </div>
        </div>
      </aside>

      <footer className="landing-footer">
        <span>Draft first.</span><span>Review in context.</span><span>Publish with intent.</span>
      </footer>
    </main>
  );
}
