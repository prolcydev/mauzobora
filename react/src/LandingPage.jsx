import React, { useState } from 'react';
import './landing.css';

const features = [
  { icon: 'fa-cash-register', number: '01', title: 'Sell with ease', text: 'Record sales, receive payments and keep every transaction organised.' },
  { icon: 'fa-boxes-stacked', number: '02', title: 'Stay on top of stock', text: 'Know what is available, what is running low and what needs restocking.' },
  { icon: 'fa-users', number: '03', title: 'Know your customers', text: 'Keep customer details and follow up on balances with confidence.' },
  { icon: 'fa-chart-line', number: '04', title: 'Understand your business', text: 'See sales, expenses and profit in clear, useful business reports.' }
];

const steps = [
  { number: '01', title: 'Create your account', text: 'Register your business and set up your shop workspace.' },
  { number: '02', title: 'Add your products', text: 'Organise your items, prices and opening stock.' },
  { number: '03', title: 'Run your shop', text: 'Record sales, manage expenses and follow your progress.' }
];

const plans = [
  { name: 'Basic', price: '400,000', description: 'The essentials for a small shop.', items: ['Up to 300 products', 'Up to 300 customers', '90 days of reports'] },
  { name: 'Premium', price: '500,000', description: 'More room to grow your business.', items: ['Unlimited products and customers', 'All-time reports', 'Business analytics'], featured: true },
  { name: 'Ultra', price: '600,000', description: 'A complete year of business tools.', items: ['Everything in Premium', '12 months of access', 'Priority support'] }
];

const questions = [
  { q: 'What is Mauzobora?', a: 'Mauzobora is a shop management system that brings sales, products, stock, customers, expenses and business reports together in one workspace.' },
  { q: 'How do I get started?', a: 'Create an account, register your shop and choose a subscription plan. Your shop features become active after your payment is confirmed.' },
  { q: 'Can I use Mauzobora on my phone?', a: 'Yes. Mauzobora is designed to work on desktop computers, tablets and mobile phones through a web browser.' },
  { q: 'How much does a subscription cost?', a: 'Basic is TSh 400,000 per year, Premium is TSh 500,000 per year and Ultra is TSh 600,000 per year.' },
  { q: 'How can I get support?', a: 'Contact our support team on WhatsApp or phone at +255 621 658 007.' }
];

function Brand() {
  return <a className="mz-brand" href="/" aria-label="Mauzobora home"><img className="mz-brand-logo" src="/mauzobora-logo.svg" alt="" /><span className="mz-brand-name">mauzobora<small>SHOP MANAGEMENT</small></span></a>;
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return <div className="mz-site mz-niajiri">
    <div className="mz-topline">
      <div className="mz-container mz-topline-inner">
        <span>Simple tools for smarter shop management</span>
        <a href="https://wa.me/255621658007" target="_blank" rel="noreferrer"><i className="fa-brands fa-whatsapp" /> Talk to our team</a>
      </div>
    </div>
    <header className="mz-header">
      <div className="mz-container mz-header-inner">
        <Brand />
        <button className="mz-menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><i className={menuOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars'} /></button>
        <nav className={menuOpen ? 'mz-nav mz-nav-open' : 'mz-nav'} aria-label="Main navigation">
          <a href="#why-mauzobora" onClick={closeMenu}>Why Mauzobora</a>
          <a href="#features" onClick={closeMenu}>Features</a>
          <a href="#how-it-works" onClick={closeMenu}>How it works</a>
          <a href="#pricing" onClick={closeMenu}>Pricing</a>
          <a href="/blog/" onClick={closeMenu}>Resources</a>
          <a href="/sw/" onClick={closeMenu} lang="sw">Kiswahili</a>
          <a className="mz-nav-login" href="/app" onClick={closeMenu}>Sign in</a>
          <a className="mz-nav-start" href="/app" onClick={closeMenu}>Get started <i className="fa-solid fa-arrow-right" /></a>
        </nav>
      </div>
    </header>

    <main>
      <section className="mz-hero" id="why-mauzobora">
        <div className="mz-container mz-hero-grid">
          <div className="mz-hero-copy">
            <span className="mz-kicker"><i className="fa-solid fa-circle-check" /> MADE FOR BUSINESSES IN TANZANIA</span>
            <h1>Run your shop.<br /><em>Grow with clarity.</em></h1>
            <p>Take control of sales, stock, customers and expenses with one simple shop management system.</p>
            <div className="mz-hero-actions">
              <a className="mz-button mz-button-primary" href="/app">Get started <i className="fa-solid fa-arrow-right" /></a>
              <a className="mz-button mz-button-quiet" href="#features">Discover Mauzobora</a>
            </div>
            <div className="mz-hero-proof"><span><i className="fa-solid fa-check" /> Sales tracking</span><span><i className="fa-solid fa-check" /> Stock control</span><span><i className="fa-solid fa-check" /> Clear reports</span></div>
          </div>
          <div className="mz-hero-visual">
            <div className="mz-visual-orbit mz-visual-orbit-one"></div><div className="mz-visual-orbit mz-visual-orbit-two"></div>
            <div className="mz-hero-image-wrap">
              <img src="/mauzobora-hero.webp" alt="A shop owner using Mauzobora to manage their business" fetchPriority="high" decoding="async" />
            </div>
            <div className="mz-floating-note mz-note-sales"><span className="mz-note-icon"><i className="fa-solid fa-chart-column" /></span><span><b>Sales overview</b><small>Know how your shop is doing</small></span></div>
            <div className="mz-floating-note mz-note-stock"><span className="mz-note-icon"><i className="fa-solid fa-boxes-stacked" /></span><span><b>Stock organised</b><small>Keep products in check</small></span></div>
          </div>
        </div>
        <div className="mz-container mz-hero-bottom"><span>ONE WORKSPACE FOR YOUR BUSINESS</span><span className="mz-hero-bottom-line"></span><span>SALES · STOCK · CUSTOMERS · REPORTS</span></div>
      </section>

      <section className="mz-intro-section">
        <div className="mz-container mz-intro-grid">
          <div><span className="mz-section-kicker">A BETTER WAY TO MANAGE</span><h2>Everything your shop needs.<br /><em>All in one place.</em></h2></div>
          <p>Running a business means keeping track of many moving parts. Mauzobora brings your daily shop activities together, so you can spend less time juggling records and more time serving customers.</p>
        </div>
      </section>

      <section className="mz-feature-section" id="features">
        <div className="mz-container">
          <div className="mz-section-head">
            <div><span className="mz-section-kicker">WHAT YOU CAN DO</span><h2>Tools that work as hard<br />as you do.</h2></div>
            <p>Practical features to help you stay organised, make informed decisions and keep your business moving.</p>
          </div>
          <div className="mz-feature-grid">{features.map(feature => <article className="mz-feature-card" key={feature.number}>
            <div className="mz-feature-top"><span className="mz-feature-icon"><i className={'fa-solid ' + feature.icon} /></span><span className="mz-feature-number">{feature.number}</span></div>
            <h3>{feature.title}</h3><p>{feature.text}</p><a href="/app">Explore feature <i className="fa-solid fa-arrow-right" /></a>
          </article>)}</div>
        </div>
      </section>

      <section className="mz-benefit-section">
        <div className="mz-container mz-benefit-grid">
          <div className="mz-benefit-visual"><div className="mz-benefit-image-frame"><img src="/mauzobora-hero-mobile.webp" alt="Mauzobora shop management experience on a mobile device" loading="lazy" /></div><div className="mz-benefit-stamp"><i className="fa-solid fa-store" /><span>MADE FOR<br />YOUR SHOP</span></div></div>
          <div className="mz-benefit-copy"><span className="mz-section-kicker">YOUR BUSINESS, IN VIEW</span><h2>Make every business decision with <em>more confidence.</em></h2><p>Get a clearer picture of what is happening in your shop. Keep your records together and use the information to plan your next move.</p>
            <ul><li><i className="fa-solid fa-check" /> See sales and expenses in one place</li><li><i className="fa-solid fa-check" /> Keep an eye on stock levels</li><li><i className="fa-solid fa-check" /> Understand business performance</li></ul>
            <a className="mz-inline-link" href="/app">Explore your workspace <i className="fa-solid fa-arrow-right" /></a>
          </div>
        </div>
      </section>

      <section className="mz-steps-section" id="how-it-works">
        <div className="mz-container">
          <div className="mz-section-head mz-section-head-center"><div><span className="mz-section-kicker">GET STARTED IN THREE STEPS</span><h2>Simple to start.<br /><em>Easy to keep using.</em></h2></div><p>Set up your shop and bring your everyday business activities into one organised place.</p></div>
          <div className="mz-steps-grid">{steps.map(step => <article className="mz-step" key={step.number}><span className="mz-step-number">{step.number}</span><div className="mz-step-rule"></div><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
          <div className="mz-steps-action"><a className="mz-button mz-button-primary" href="/app">Create your account <i className="fa-solid fa-arrow-right" /></a></div>
        </div>
      </section>

      <section className="mz-pricing-section" id="pricing">
        <div className="mz-container">
          <div className="mz-section-head"><div><span className="mz-section-kicker">STRAIGHTFORWARD SUBSCRIPTIONS</span><h2>Choose what fits<br /><em>your business.</em></h2></div><p>One annual subscription gives your shop access to the tools in your selected plan. All prices are in Tanzanian Shillings.</p></div>
          <div className="mz-plans">{plans.map(plan => <article className={plan.featured ? 'mz-plan mz-plan-featured' : 'mz-plan'} key={plan.name}>
            {plan.featured && <span className="mz-plan-label">MOST POPULAR</span>}
            <h3>{plan.name}</h3><p className="mz-plan-description">{plan.description}</p>
            <div className="mz-plan-price"><small>TSh</small> {plan.price}</div><div className="mz-plan-period">Billed annually</div>
            <ul>{plan.items.map(item => <li key={item}><i className="fa-solid fa-check" />{item}</li>)}</ul>
            <a className={plan.featured ? 'mz-plan-button mz-plan-button-primary' : 'mz-plan-button'} href="/app">Choose {plan.name}</a>
          </article>)}</div>
          <p className="mz-pricing-note">Your shop is activated after your subscription payment is confirmed.</p>
        </div>
      </section>

      <section className="mz-faq-section">
        <div className="mz-container mz-faq-grid">
          <div className="mz-faq-intro"><span className="mz-section-kicker">NEED A HAND?</span><h2>Questions?<br /><em>We can help.</em></h2><p>Find quick answers about getting started with Mauzobora. If you need more help, our support team is ready to assist.</p><a className="mz-inline-link" href="https://wa.me/255621658007" target="_blank" rel="noreferrer">Talk to support <i className="fa-solid fa-arrow-right" /></a></div>
          <div className="mz-faq-list">{questions.map((item, index) => <details className="mz-faq-item" key={item.q} open={index === 0}><summary>{item.q}<i className="fa-solid fa-plus" /></summary><p>{item.a}</p></details>)}</div>
        </div>
      </section>

      <section className="mz-cta-section">
        <div className="mz-container mz-cta-inner"><div><span className="mz-cta-kicker">YOUR NEXT CHAPTER STARTS HERE</span><h2>Give your shop the<br />management it deserves.</h2><p>Bring your business activities together with Mauzobora.</p></div><a className="mz-button mz-button-light" href="/app">Get started today <i className="fa-solid fa-arrow-right" /></a></div>
      </section>
    </main>

    <footer className="mz-footer">
      <div className="mz-container">
        <div className="mz-footer-main">
          <div className="mz-footer-about"><Brand /><p>Simple shop management for businesses in Tanzania. Keep sales, stock and business records in one place.</p><a className="mz-footer-whatsapp" href="https://wa.me/255621658007" target="_blank" rel="noreferrer"><i className="fa-brands fa-whatsapp" /> +255 621 658 007</a></div>
          <div><b>Explore</b><a href="#why-mauzobora">Why Mauzobora</a><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#pricing">Pricing</a></div>
          <div><b>Your account</b><a href="/app">Sign in</a><a href="/app">Create account</a><a href="/sw/">Kiswahili</a></div>
          <div><b>Resources</b><a href="/blog/">Business guides</a><a href="/terms">Terms and conditions</a><a href="/privacy">Privacy policy</a><a href="mailto:support@mauzobora.co.tz">Email support</a></div>
        </div>
        <div className="mz-footer-bottom"><span>© {new Date().getFullYear()} Mauzobora. All rights reserved.</span><span>Made for businesses in Tanzania</span></div>
      </div>
    </footer>
  </div>;
}
