'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Preview = { title: string; body: string } | null;

const steps = [
  {
    step: '01',
    title: 'Discovering the right NGOs',
    cta: 'Launch Discovery',
    href: '/ngo-discovery',
    preview: 'Select a region, run general discovery, add bulk/referral outputs, and build the lead pool.'
  },
  {
    step: '02',
    title: 'Ranking them',
    cta: 'Open Rankings',
    href: '/progress',
    preview: 'Send lead-pool rows to PM review, capture 1–5 scores, and consolidate the strongest candidates.'
  },
  {
    step: '03',
    title: 'Contacting and tracking them',
    cta: 'Open Tracker',
    href: '/progress',
    preview: 'Move final shortlisted NGOs into an outreach tracker with owner, status, next action, and notes.'
  }
];

export default function Home() {
  const [revealed, setRevealed] = useState(false);
  const [preview, setPreview] = useState<Preview>(null);

  useEffect(() => {
    const section = document.getElementById('how');
    if (!section) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setRevealed(true);
        observer.disconnect();
      }
    }, { threshold: 0.24, rootMargin: '0px 0px -10% 0px' });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return (
    <main className="lp-page">
      <section className="lp-hero" id="top">
        <div className="lp-internal-note">For internal use only</div>
        <div className="lp-hero-core">
          <h1 className="lp-hero-title">DFP <span>2.0</span></h1>
          <p className="lp-hero-subtitle">Find the best NGOs</p>
        </div>
        <a className="lp-scroll-cue" href="#how" aria-label="Scroll down to How it works">
          <span>Scroll down</span>
          <i><b /></i>
        </a>
      </section>

      <section className="lp-how" id="how">
        <div className="lp-how-inner">
          <h2 className={revealed ? 'lp-how-title is-visible' : 'lp-how-title'}>How it works</h2>
          <div className="lp-process-grid">
            {steps.map((item, index) => (
              <article className={revealed ? 'lp-process-unit is-visible' : 'lp-process-unit'} style={{ transitionDelay: revealed ? `${index * 150}ms` : '0ms' }} key={item.step}>
                <div className="lp-process-frame">
                  <div className="lp-process-card">
                    <div className="lp-process-top">
                      <span className="lp-step-label"><i />{item.step}</span>
                      <button
                        type="button"
                        className="lp-preview-button"
                        onClick={() => setPreview({ title: item.title, body: item.preview })}
                      >
                        <span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 2.2v7.6L9.3 6z" /></svg></span>
                        Watch preview
                      </button>
                    </div>
                    <h3>{item.title}</h3>
                  </div>
                  <div className="lp-external-action">
                    <Link className="lp-external-cta" href={item.href}>
                      {item.cta}
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.2 4.8a1 1 0 0 1 1.4 0l6 6a1 1 0 0 1 0 1.4l-6 6a1 1 0 1 1-1.4-1.4l4.3-4.3H4a1 1 0 1 1 0-2h13.5l-4.3-4.3a1 1 0 0 1 0-1.4z" /></svg>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {preview && (
        <div className="lp-modal" role="dialog" aria-modal="true" onClick={() => setPreview(null)}>
          <div className="lp-modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="lp-modal-head">
              <h3>{preview.title}</h3>
              <button type="button" onClick={() => setPreview(null)} aria-label="Close preview">×</button>
            </div>
            <div className="lp-modal-demo">
              <div className="lp-modal-caption"><p>{preview.body}</p></div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
