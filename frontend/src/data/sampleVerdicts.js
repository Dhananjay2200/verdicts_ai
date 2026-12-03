export const RAIL_CATEGORIES = ['All', 'Legal News', 'Criminal', 'Civil', 'Constitutional', 'Tech & IP'];

export function mapToRailCategory(rawCategory = '') {
  const c = String(rawCategory).toLowerCase();
  if (c.includes('criminal') || c.includes('due process')) return 'Criminal';
  if (c.includes('constitutional') || c.includes('democratic') || c.includes('human rights') || c.includes('free speech')) {
    return 'Constitutional';
  }
  if (c.includes('tech') || c.includes('privacy') || c.includes('intellectual') || c.includes('patent')) {
    return 'Tech & IP';
  }
  return 'Civil';
}

export function deriveOutcome(article = {}) {
  if (article.outcome) return article.outcome;
  const text = `${article.title || ''} ${article.key_holding || ''} ${article.summary || ''}`.toLowerCase();
  if (text.includes('overturn') || text.includes('struck down') || text.includes('vacat') || text.includes('revers')) {
    return 'Overturned';
  }
  if (text.includes('acquit') || text.includes('not guilty') || text.includes('dismissed')) {
    return 'Acquitted';
  }
  return 'Upheld';
}

export function computeReadTime(article = {}) {
  if (article.read_time) return article.read_time;
  const words = String(article.content || article.summary || '').trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(3, Math.ceil(words / 220));
  return `${mins} min read`;
}

export const SAMPLE_VERDICTS = [
  {
    id: 9001,
    slug: 'ai-training-fair-use-threshold',
    title: 'Federal Appeals Court Sets Clear Guardrails on AI Training & Copyrighted Books',
    case_name: 'Authors Guild v. Horizon Compute',
    citation: '2nd Cir. No. 25-1184 (2026)',
    court: 'U.S. Court of Appeals, Second Circuit',
    jurisdiction: 'United States',
    category: 'Tech, AI & Digital Privacy',
    railCategory: 'Tech & IP',
    outcome: 'Overturned',
    decision_date: 'Nov 18, 2026',
    read_time: '6 min read',
    vote_split: '3-0 Panel',
    is_landmark: true,
    likes_count: 42,
    summary:
      'In plain English: scraping entire commercial books without licensing fails fair use when the model reproduces recognizable passages for paying subscribers.',
    key_holding:
      'Transformative purpose alone cannot excuse verbatim memorization risks when a licensing market for training corpora already exists.',
    content:
      '## What Happened\n\nA three-judge panel reversed a lower summary judgment, holding that commercial AI developers must prove their training pipelines neither memorize protected prose nor substitute for established book-licensing markets.\n\n## Why It Matters\n\nPublishers and independent writers gain concrete leverage to negotiate licensing fees, while open-research datasets retain safe-harbor protections when outputs are non-substitutive.',
  },
  {
    id: 9002,
    slug: 'digital-warrant-geofence-limits',
    title: 'Supreme Court Curbs Blanket Geofence Warrants in Urban Protest Investigations',
    case_name: 'State v. Morales',
    citation: '608 U.S. 214 (2026)',
    court: 'Supreme Court of the United States',
    jurisdiction: 'United States',
    category: 'Constitutional & Democratic Law',
    railCategory: 'Constitutional',
    outcome: 'Overturned',
    decision_date: 'Nov 12, 2026',
    read_time: '7 min read',
    vote_split: '7-2 Majority',
    is_landmark: true,
    likes_count: 68,
    summary:
      'Police cannot sweep location histories of thousands of innocent bystanders near a public square without individualized probable cause.',
    key_holding:
      'Dragnet reverse-location searches violate the Fourth Amendment particularity requirement when drawn around busy civic corridors.',
    content:
      '## What Happened\n\nInvestigators obtained a geofence warrant covering a four-block downtown radius during an evening demonstration, pulling anonymized device coordinates for over 3,400 phones.\n\n## Plain-English Takeaway\n\nThe Court ruled that digital convenience does not erase constitutional particularity: warrants must target specific suspects or narrow windows with minimal bystander exposure.',
  },
  {
    id: 9003,
    slug: 'municipal-algorithmic-bail-audit',
    title: 'High Court Mandates Open Source Audits for Pretrial Risk-Scoring Software',
    case_name: 'In re Pretrial Transparency Petition',
    citation: 'UKSC 41 (2026)',
    court: 'Supreme Court of the United Kingdom',
    jurisdiction: 'United Kingdom & Commonwealth',
    category: 'Criminal Justice & Due Process',
    railCategory: 'Criminal',
    outcome: 'Upheld',
    decision_date: 'Nov 04, 2026',
    read_time: '5 min read',
    vote_split: '5-0 Unanimous',
    is_landmark: false,
    likes_count: 31,
    summary:
      'Defendants facing detention based on automated risk scores have a due-process right to inspect the weights and error rates behind the score.',
    key_holding:
      'Proprietary trade-secret claims cannot shield algorithmic sentencing or bail tools from adversarial defense testing.',
    content:
      '## What Happened\n\nDefense counsel challenged a pretrial detention order generated partly by a commercial risk-scoring vendor that refused to disclose calibration weights.\n\n## Plain-English Takeaway\n\nFairness in open court requires that any software influencing liberty be inspectable under protective order.',
  },
  {
    id: 9004,
    slug: 'cross-border-noncompete-ban',
    title: 'Appellate Bench Upholds Ban on Post-Employment Non-Competes for Junior Engineers',
    case_name: 'Vanguard Systems v. Patel',
    citation: '9th Cir. No. 25-4092 (2026)',
    court: 'U.S. Court of Appeals, Ninth Circuit',
    jurisdiction: 'United States',
    category: 'Corporate, Securities & Financial Regulation',
    railCategory: 'Civil',
    outcome: 'Upheld',
    decision_date: 'Oct 27, 2026',
    read_time: '4 min read',
    vote_split: '3-0 Panel',
    is_landmark: false,
    likes_count: 27,
    summary:
      'Broad two-year non-compete clauses for non-executive staff are unenforceable restraints on mobility when standard NDA protections already cover trade secrets.',
    key_holding:
      'Employers must rely on narrowly tailored confidentiality agreements rather than sweeping career freezes.',
    content:
      '## What Happened\n\nAn enterprise software firm sought an injunction blocking a mid-level engineer from joining a rival cloud team.\n\n## Plain-English Takeaway\n\nCourts will enforce genuine trade-secret NDAs, not blanket bans on changing jobs.',
  },
  {
    id: 9005,
    slug: 'wrongful-facial-match-acquittal',
    title: 'Appeals Chamber Acquits Defendant Convicted Solely on Uncorroborated Facial Match',
    case_name: 'R v. Lindqvist',
    citation: 'ECHR App. 4412/26',
    court: 'European Court of Human Rights',
    jurisdiction: 'European Union',
    category: 'Criminal Justice & Due Process',
    railCategory: 'Criminal',
    outcome: 'Acquitted',
    decision_date: 'Oct 19, 2026',
    read_time: '6 min read',
    vote_split: '7-0 Unanimous',
    is_landmark: true,
    likes_count: 54,
    summary:
      'Low-resolution CCTV facial recognition hits are investigative leads—not standalone proof beyond a reasonable doubt.',
    key_holding:
      'Convictions resting exclusively on probabilistic biometric matches without independent corroboration violate fair-trial guarantees.',
    content:
      '## What Happened\n\nA commuter was convicted after an automated transit-camera match despite alibi receipts placing him in another district.\n\n## Plain-English Takeaway\n\nBiometric software can point police toward a lead, but prosecutors still need real-world corroborating evidence.',
  },
  {
    id: 9006,
    slug: 'right-to-repair-diagnostics',
    title: 'Court Affirms Independent Repair Shops’ Access to Encrypted Tractor Diagnostics',
    case_name: 'Midwest Growers Co-op v. TerraMach',
    citation: '7th Cir. No. 25-3310 (2026)',
    court: 'U.S. Court of Appeals, Seventh Circuit',
    jurisdiction: 'United States',
    category: 'Antitrust, Monopolies & Competition',
    railCategory: 'Civil',
    outcome: 'Upheld',
    decision_date: 'Oct 11, 2026',
    read_time: '5 min read',
    vote_split: '2-1 Panel',
    is_landmark: false,
    likes_count: 39,
    summary:
      'Equipment makers cannot lock basic fault-code resets behind dealer-only encryption keys when farmers own the machinery.',
    key_holding:
      'Tying routine mechanical repairs to authorized-dealer software subscriptions constitutes an unlawful aftermarket restraint.',
    content:
      '## What Happened\n\nA cooperative of family farms sued over software locks that sidelined harvesters during peak weeks.\n\n## Plain-English Takeaway\n\nBuying hardware includes the right to have independent mechanics read error codes and fix it.',
  },
];
