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
          Try Civium in the hosted demo or directly on GitHub with the Chrome extension.
        </p>
        <p className="landing-copy">
          Both paths prepare line-level findings as drafts, keep them beside the
          relevant code, and leave the decision to publish with the reviewer.
        </p>
        <section className="demo-options" aria-label="Ways to try Civium">
          <article className="demo-option">
            <span className="option-label">Option 1</span>
            <h2>Demo web page</h2>
            <p>No install or sign-up. Review three fixture pull requests in a GitHub-style interface.</p>
            <Link className="primary-button" href="/pulls" prefetch={false}>
              Open web demo <span aria-hidden="true">→</span>
            </Link>
          </article>
          <article className="demo-option">
            <span className="option-label">Option 2</span>
            <h2>Chrome extension</h2>
            <p>Download and unzip. Open <code>chrome://extensions</code>, enable Developer mode, then load the extracted <code>extension</code> folder.</p>
            <a
              className="primary-button"
              href="https://github.com/TerryZH/civium4codereview/raw/refs/heads/main/releases/civium-code-review-preview-0.5.8.zip"
            >
              Download extension <span aria-hidden="true">↓</span>
            </a>
          </article>
        </section>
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
