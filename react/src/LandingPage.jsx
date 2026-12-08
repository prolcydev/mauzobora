import React, { useState } from 'react';
import './landing.css';

const features = [
  { icon: 'fa-cash-register', title: 'Sales and POS', text: 'Record customer purchases, take payments and keep every sale organised.' },
  { icon: 'fa-boxes-stacked', title: 'Stock control', text: 'Know what is available, what is moving and which products need attention.' },
  { icon: 'fa-users', title: 'Customer records', text: 'Keep customer details and follow up on outstanding balances.' },
  { icon: 'fa-wallet', title: 'Expenses', text: 'Record day-to-day costs so your business numbers tell the full story.' },
  { icon: 'fa-chart-line', title: 'Business reports', text: 'Understand sales, expenses and estimated profit from one dashboard.' },
  { icon: 'fa-file-export', title: 'Your business data', text: 'Keep your records organised and export data on supported plans.' }
];

const plans = [
  { name: 'Basic', price: '400,000', period: 'per year', detail: 'For small shops', items: ['Up to 300 products', 'Up to 300 customers', '90 days of reports'] },
  { name: 'Premium', price: '500,000', period: 'per year', detail: 'For growing businesses', items: ['Unlimited products and customers', 'All-time reports', 'Business analytics'], featured: true },
  { name: 'Ultra', price: '600,000', period: 'per year', detail: 'Full annual access', items: ['Everything in Premium', '12 months of access', 'Priority support'] }
];

const steps = [
  { n: '01', title: 'Create your account', text: 'Register with your email or Google account and set up your shop.' },
  { n: '02', title: 'Add your products', text: 'Enter your products, prices and opening stock to get your workspace ready.' },
  { n: '03', title: 'Run your shop', text: 'Record sales, track expenses and follow your business performance.' }
];

function Brand() {
  return <a className="mz-brand" href="/" aria-label="Mauzobora home"><img src="/mauzobora-logo.svg" alt="" /><span>mauzobora</span></a>;
}

function Arrow() {
  return <i className="fa-solid fa-arrow-right" aria-hidden="true" />;
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return <div className="mz-site">
    <div className="mz-topbar"><div className="mz-container"><span>Simple shop management for businesses in Tanzania</span><div><a href="tel:+255621658007"><i className="fa-solid fa-phone" /> +255 621 658 007</a><a href="https://wa.me/255621658007" target="_blank" rel="noreferrer"><i className="fa-brands fa-whatsapp" /> WhatsApp</a></div></div></div>
    <header className="mz-header"><div className="mz-container mz-header-inner">
      <Brand />
      <button className="mz-menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><i className={menuOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars'} /></button>
      <nav className={menuOpen ? 'mz-nav mz-nav-open' : 'mz-nav'} aria-label="Main navigation">
        <a href="#platform" onClick={closeMenu}>Platform</a><a href="#features" onClick={closeMenu}>Features</a><a href="#how" onClick={closeMenu}>How it works</a><a href="#pricing" onClick={closeMenu}>Pricing</a><a href="/blog/" onClick={closeMenu}>Guides</a><a href="/sw/" lang="sw" onClick={closeMenu}>Kiswahili</a>
        <a className="mz-login" href="/app" onClick={closeMenu}>Sign in</a><a className="mz-start" href="/app" onClick={closeMenu}>Get started <Arrow /></a>
      </nav>
    </div></header>

    <main>
      <section className="mz-hero" id="platform"><div className="mz-container mz-hero-grid">
        <div className="mz-hero-copy"><span className="mz-kicker"><i /> YOUR BUSINESS, IN ONE PLACE</span>
          <h1>Know your shop.<br /><em>Grow with confidence.</em></h1>
          <p>Sales, stock, customers, expenses and profit — bring the important parts of your business together with Mauzobora.</p>
          <div className="mz-hero-actions"><a className="mz-button mz-button-dark" href="/app">Create your account <Arrow /></a><a className="mz-watch-link" href="#features">Explore the platform <i className="fa-solid fa-arrow-down" /></a></div>
          <div className="mz-hero-note"><i className="fa-solid fa-circle-check" /> Easy to use on your phone, tablet or computer.</div>
        </div>
        <div className="mz-hero-visual"><img src="/mauzobora-hero.webp" alt="Mauzobora shop management platform in a retail shop" fetchPriority="high" /><div className="mz-visual-caption"><span><i className="fa-solid fa-shield-halved" /> Your shop records in one workspace</span><span>Made for Tanzania</span></div></div>
      </div></section>

      <section className="mz-intro-strip"><div className="mz-container"><span><i className="fa-solid fa-receipt" /> Record sales</span><span><i className="fa-solid fa-boxes-stacked" /> Track stock</span><span><i className="fa-solid fa-chart-pie" /> Understand profit</span><span><i className="fa-solid fa-mobile-screen-button" /> Work anywhere</span></div></section>

      <section className="mz-section" id="features"><div className="mz-container">
        <div className="mz-section-head"><div><span className="mz-overline">ONE CONNECTED WORKSPACE</span><h2>Everything your shop needs<br />to stay organised.</h2></div><p>Move beyond scattered notebooks and guesswork. Keep your daily business activity together and easier to understand.</p></div>
        <div className="mz-feature-grid">{features.map((f, i) => <article className="mz-feature" key={f.title}><span className="mz-feature-index">0{i + 1}</span><div className="mz-feature-icon"><i className={'fa-solid ' + f.icon} /></div><h3>{f.title}</h3><p>{f.text}</p></article>)}</div>
      </div></section>

      <section className="mz-product-section"><div className="mz-container mz-product-grid">
        <div className="mz-product-image"><img src="/mauzobora-dashboard-preview.webp" alt="Mauzobora business dashboard preview showing shop performance" loading="lazy" /></div>
        <div className="mz-product-copy"><span className="mz-overline">A CLEAR VIEW OF YOUR BUSINESS</span><h2>Make decisions with your numbers, not guesswork.</h2><p>See the activity that matters in one place. Understand how much you have sold, what you have spent, which products need attention and how your business is performing.</p>
          <ul><li><i className="fa-solid fa-check" /> Sales and expense summaries</li><li><i className="fa-solid fa-check" /> Product and stock visibility</li><li><i className="fa-solid fa-check" /> Customer and transaction records</li></ul><a className="mz-inline-link" href="/app">Explore your dashboard <Arrow /></a>
        </div>
      </div></section>

      <section className="mz-section mz-how" id="how"><div className="mz-container">
        <div className="mz-section-head"><div><span className="mz-overline">GET STARTED</span><h2>From setup to your<br />first recorded sale.</h2></div><p>Getting organised should not be complicated. Set up your shop and start using the tools at your own pace.</p></div>
        <div className="mz-steps">{steps.map(s => <article key={s.n}><span>{s.n}</span><div><h3>{s.title}</h3><p>{s.text}</p></div></article>)}</div>
      </div></section>

      <section className="mz-business-section"><div className="mz-container mz-business-inner"><div><span className="mz-overline">MADE FOR LOCAL BUSINESS</span><h2>One system. Different kinds of shops.</h2><p>Whether you sell groceries, clothes, hardware or everyday essentials, keep your business records in one place.</p></div><div className="mz-business-types"><span><i className="fa-solid fa-basket-shopping" /> Retail shops</span><span><i className="fa-solid fa-warehouse" /> Wholesalers</span><span><i className="fa-solid fa-shirt" /> Clothing shops</span><span><i className="fa-solid fa-screwdriver-wrench" /> Hardware</span><span><i className="fa-solid fa-mobile-screen-button" /> Electronics</span><span><i className="fa-solid fa-pills" /> Pharmacies</span></div></div></section>

      <section className="mz-pricing-section" id="pricing"><div className="mz-container">
        <div className="mz-section-head"><div><span className="mz-overline">SIMPLE, TRANSPARENT PRICING</span><h2>Choose a plan that<br />fits your business.</h2></div><p>Start by creating your account. Choose the plan that gives your shop the tools and capacity it needs.</p></div>
        <div className="mz-plans">{plans.map(p => <article className={p.featured ? 'mz-plan mz-plan-featured' : 'mz-plan'} key={p.name}>{p.featured && <span className="mz-popular">RECOMMENDED</span>}<h3>{p.name}</h3><p className="mz-plan-detail">{p.detail}</p><div className="mz-price"><small>TSh</small> {p.price}</div><span className="mz-period">{p.period}</span><ul>{p.items.map(item => <li key={item}><i className="fa-solid fa-check" /> {item}</li>)}</ul><a className={p.featured ? 'mz-button mz-button-green' : 'mz-button mz-button-outline'} href="/app">Choose {p.name} <Arrow /></a></article>)}</div>
        <p className="mz-pricing-footnote">All prices are in Tanzanian Shillings and cover 12 months. Choose a subscription to activate your shop; access begins after your payment is confirmed.</p>
      </div></section>

      <section className="mz-final-cta"><div className="mz-container"><div><span className="mz-overline">YOUR NEXT STEP</span><h2>Give your business a clearer view.</h2><p>Create your Mauzobora account and organise your shop from one place.</p></div><a className="mz-button mz-button-light" href="/app">Get started today <Arrow /></a></div></section>
    </main>

    <footer className="mz-footer"><div className="mz-container"><div className="mz-footer-grid"><div className="mz-footer-about"><Brand /><p>Practical tools to help Tanzanian businesses manage sales, stock and day-to-day operations.</p></div><div><b>Platform</b><a href="#features">Features</a><a href="#how">How it works</a><a href="#pricing">Pricing</a></div><div><b>Resources</b><a href="/blog/">Business guides</a><a href="/terms">Terms and conditions</a><a href="/privacy">Privacy policy</a></div><div><b>Contact</b><a href="tel:+255621658007">+255 621 658 007</a><a href="https://wa.me/255621658007">WhatsApp support</a><a href="mailto:support@mauzobora.co.tz">Email support</a></div></div><div className="mz-footer-bottom"><span>© {new Date().getFullYear()} Mauzobora. All rights reserved.</span><span>Built for business in Tanzania.</span></div></div></footer>
  </div>;
}
