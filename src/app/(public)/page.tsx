import Link from "next/link";
import Image from "next/image";

const information = [
  {
    icon: "◷",
    title: "Ceremony & Timings",
    description: "Synchronized Vedic Muhurtham and evening royal reception held within the Haveli courtyards.",
    foot: "Courtyard of Whispering Fountains",
    kind: "schedule",
  },
  {
    icon: "⌖",
    title: "Location & Arrival",
    description: "Babaji Ka Thikana, Goner Rd, Jaipur, Rajasthan 303012. Private entrance via Royal Gate IV.",
    foot: "Direct gate access enabled",
    kind: "arrival",
  },
  {
    icon: "♧",
    title: "Attire & Aesthetic",
    description: "Royal Festive & Traditional Splendor. Guests are warmly invited to weave heritage textiles.",
    foot: "Styling suite on grounds",
    kind: "attire",
  },
  {
    icon: "✈",
    title: "Accommodations & Transit",
    description: "Exclusive villa arrangements with high-touch airport transfers from Jaipur International (JAI).",
    foot: "Concierge code: ROY-SINGH",
    kind: "travel",
  },
];

function DetailCard({ item }: { item: (typeof information)[number] }) {
  return (
    <article className={`detail-card detail-card-${item.kind}`}>
      <div className="detail-icon" aria-hidden="true">{item.icon}</div>
      <h3>{item.title}</h3>
      <p>{item.description}</p>
      {item.kind === "schedule" && (
        <div className="timing-list">
          <div><span className="gold-dot" /><p><strong>4:30 PM</strong><span>Sacred Muhurtham &amp; Pheras</span></p></div>
          <div><span className="red-dot" /><p><strong>7:30 PM</strong><span>Varmala &amp; Imperial Banquet</span></p></div>
        </div>
      )}
      {item.kind === "arrival" && (
        <div className="detail-callouts"><span>♧ &nbsp; Valet &amp; Chauffeur Lounge</span><span>♨ &nbsp; Welcome Concierge Porters</span></div>
      )}
      {item.kind === "attire" && (
        <div className="palette-row" aria-label="Recommended palette"><span>Deep Red</span><span>Warm Gold</span><span>Champagne</span></div>
      )}
      {item.kind === "travel" && (
        <div className="detail-callouts"><span>▣ &nbsp; Private Chauffeur Shuttles</span><span>◉ &nbsp; 24/7 Dedicated Suite Desk</span></div>
      )}
      <div className="detail-foot"><span aria-hidden="true">◇</span>{item.foot}</div>
    </article>
  );
}

export default function WeddingLandingPage() {
  return (
    <main className="wedding-page">
      <header className="wedding-header">
        <Link className="wedding-brand" href="/" aria-label="Make My Marriage home">
          <Image className="brand-logo" src="/brand.svg" alt="Make My Marriage — Wedding Concierge and Management" width={200} height={80} priority />
        </Link>
        <Link className="management-link" href="/login">Management Login</Link>
      </header>

      <section className="wedding-hero" aria-labelledby="couple-names">
        <div className="hero-arch" aria-hidden="true"><span>✦</span></div>
        <p className="wedding-kicker"><i />The Wedding Celebration Of<i /></p>
        <h1 id="couple-names"><span className="desktop-names">Aanya Roy <em>&amp;</em> Devendra Singhania</span><span className="mobile-names">Ananya <em>&amp;</em> Devendra</span></h1>
        <p className="wedding-tagline">“Every detail, beautifully in place.”</p>
        <div className="hero-divider" aria-hidden="true"><span /></div>
        <div className="wedding-particulars">
          <div className="particular-item">
            <span className="particular-icon" aria-hidden="true">▦</span>
            <div><small>Auspicious Date</small><strong>Saturday, November 28, 2026</strong></div>
          </div>
          <span className="particular-divider" />
          <div className="particular-item">
            <span className="particular-icon" aria-hidden="true">⌂</span>
            <div><small>Palatial Sanctuary</small><strong>The Oberoi Rajvilas, Jaipur</strong></div>
          </div>
        </div>
        <div className="hero-ctas">
          <a className="wedding-button primary-button" href="#rsvp-inquiry">Confirm Attendance <span aria-hidden="true">→</span></a>
          <a className="wedding-button secondary-button" href="#schedule"><span aria-hidden="true">◇</span>View Itinerary</a>
        </div>
        <p className="mobile-concierge"><span>✦</span> Royal wedding concierge in attendance <span>✦</span></p>
      </section>

      <section className="schedule-section" id="schedule">
        <div className="section-intro">
          <p className="wedding-kicker">Ceremonial Framework</p>
          <h2>The Sacred Nuptials &amp; Gatherings</h2>
          <p>A seamless celebration orchestrating classic Rajasthani court customs, sacred Vedic traditions, and elevated hospitality.</p>
        </div>
        <div className="detail-grid">
          {information.map((item) => <DetailCard key={item.kind} item={item} />)}
        </div>
        <section className="rsvp-section" id="rsvp-inquiry" aria-labelledby="rsvp-heading">
          <div className="rsvp-copy">
            <p className="rsvp-deadline">⌛ &nbsp; Response requested by October 15, 2026</p>
            <h2 id="rsvp-heading">RSVP &amp; Guest Inquiries</h2>
            <p>Kindly confirm your presence and any personalized dietary requirements or restrictions (Jain, Satvik, Gluten-Free) to ensure seamless hospitality.</p>
            <div className="contact-row"><span>✉ &nbsp; concierge@makemymarriage.com</span><span>☎ &nbsp; +91 (0) 141 268 0101</span></div>
          </div>
          <div className="rsvp-form-preview">
            <div className="form-grid">
              <label>Full Name<input placeholder="Your name" disabled /></label>
              <label>Party Size<select disabled defaultValue="1"><option value="1">1 Guest</option></select></label>
              <label className="dietary-field">Dietary &amp; Sanctuary Preferences<input placeholder="e.g. Pure Vegetarian, Satvik, Nut Allergy" disabled /></label>
            </div>
            <div className="form-footer"><span>◇ &nbsp; Personal invitation required to RSVP</span><button type="button" disabled>Send RSVP</button></div>
          </div>
        </section>
      </section>

      <footer className="wedding-footer">
        <div className="footer-main"><strong>Make My Marriage <span>•</span></strong><span>Royal Wedding Concierge</span><p>Private Concierge Desk: <a href="mailto:concierge@makemymarriage.com">concierge@makemymarriage.com</a></p></div>
        <div className="footer-bottom"><span>Design preview · sample wedding details</span><span>Sanctuary of royal elegance &amp; discretion</span></div>
      </footer>
    </main>
  );
}
