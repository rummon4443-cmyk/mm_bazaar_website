const migrationStages = [
  "বর্তমান পণ্যের ক্যাটালগ ও ক্যাটাগরি",
  "কাস্টমার অ্যাকাউন্ট, কার্ট ও অর্ডার",
  "নিরাপদ চেকআউট ও পেমেন্ট যাচাই",
  "SEO, PWA এবং মোবাইল অভিজ্ঞতা",
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden">
      <div className="site-shell">
        <header className="site-header">
          <a className="brand" href="/" aria-label="MM BAZAAR home">
            <span className="brand-mark">MM</span>
            <span>
              <strong>MM BAZAAR</strong>
              <small>আপনার বিশ্বস্ত অনলাইন শপ</small>
            </span>
          </a>
          <span className="preview-label">নতুন ওয়েব প্ল্যাটফর্ম</span>
        </header>

        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">MM BAZAAR · NEXT GENERATION</span>
            <h1>
              আপনার পছন্দের
              <br />
              অনলাইন বাজার।
            </h1>
            <p>
              পরিচিত MM BAZAAR অভিজ্ঞতাকে আরও দ্রুত, সহজ এবং নির্ভরযোগ্য
              করতে নতুন ওয়েব প্ল্যাটফর্ম তৈরি হচ্ছে।
            </p>
            <div className="hero-actions">
              <a className="primary-link" href="https://mm-bazaar.web.app/">
                বর্তমান ওয়েবসাইট দেখুন
                <span aria-hidden="true">↗</span>
              </a>
              <span className="build-note">Migration preview · Not live</span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="market-card">
              <span className="market-card-icon">৳</span>
              <span className="market-card-line line-long" />
              <span className="market-card-line line-short" />
              <span className="market-card-tag">MM BAZAAR</span>
            </div>
            <span className="floating-dot dot-one" />
            <span className="floating-dot dot-two" />
          </div>
        </section>

        <section className="progress-section" aria-labelledby="progress-title">
          <div className="section-heading">
            <span className="eyebrow">BUILDING IN PROGRESS</span>
            <h2 id="progress-title">যে অভিজ্ঞতাগুলো তৈরি হচ্ছে</h2>
          </div>
          <div className="stage-grid">
            {migrationStages.map((stage, index) => (
              <article className="stage-card" key={stage}>
                <span className="stage-number">0{index + 1}</span>
                <p>{stage}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="site-footer">
          <span>© {new Date().getFullYear()} MM BAZAAR</span>
          <span>একটি নতুন অভিজ্ঞতা তৈরি হচ্ছে</span>
        </footer>
      </div>
    </main>
  );
}
