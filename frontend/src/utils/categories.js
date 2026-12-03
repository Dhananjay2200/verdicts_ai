/**
 * Short, user-friendly legal category labels and category-wise card colors
 * for Verdicts AI (compatible with both Light & Dark modes).
 */
export const SHORT_LEGAL_CATEGORIES = {
  'Constitutional & Democratic Law': 'Constitutional Law',
  'Tech, AI & Digital Privacy': 'Tech & AI Law',
  'Antitrust, Monopolies & Competition': 'Antitrust',
  'Human Rights & Civil Liberties': 'Human Rights',
  'Environmental & Climate Justice': 'Climate & Environment',
  'Corporate, Securities & Financial Regulation': 'Corporate & Finance',
  'Criminal Justice & Due Process': 'Criminal Justice',
  'Intellectual Property & Patent Law': 'IP & Patents',
  'International Sovereignty & Arbitration': 'International Law',
  'Labor & Employment Rights': 'Labor Rights',
  'Healthcare & Bioethics': 'Health & Bioethics',
  'Free Speech, Defamation & Media Law': 'Free Speech & Media',
};

export const LEGAL_CATEGORY_COLORS = {
  'Constitutional & Democratic Law': {
    badge: 'bg-amber-500/20 text-amber-700 border border-amber-500/40',
    solid: 'bg-amber-600 text-white border border-amber-400/50',
    dot: 'bg-amber-500',
    card: '!bg-amber-500/[0.14] !border-amber-500/45 hover:!border-amber-500/75',
  },
  'Tech, AI & Digital Privacy': {
    badge: 'bg-cyan-500/20 text-cyan-600 border border-cyan-500/40',
    solid: 'bg-cyan-600 text-white border border-cyan-400/50',
    dot: 'bg-cyan-500',
    card: '!bg-cyan-500/[0.14] !border-cyan-500/45 hover:!border-cyan-500/75',
  },
  'Antitrust, Monopolies & Competition': {
    badge: 'bg-indigo-500/20 text-indigo-600 border border-indigo-500/40',
    solid: 'bg-indigo-600 text-white border border-indigo-400/50',
    dot: 'bg-indigo-500',
    card: '!bg-indigo-500/[0.14] !border-indigo-500/45 hover:!border-indigo-500/75',
  },
  'Human Rights & Civil Liberties': {
    badge: 'bg-rose-500/20 text-rose-600 border border-rose-500/40',
    solid: 'bg-rose-600 text-white border border-rose-400/50',
    dot: 'bg-rose-500',
    card: '!bg-rose-500/[0.14] !border-rose-500/45 hover:!border-rose-500/75',
  },
  'Environmental & Climate Justice': {
    badge: 'bg-emerald-500/20 text-emerald-700 border border-emerald-500/40',
    solid: 'bg-emerald-600 text-white border border-emerald-400/50',
    dot: 'bg-emerald-500',
    card: '!bg-emerald-500/[0.14] !border-emerald-500/45 hover:!border-emerald-500/75',
  },
  'Corporate, Securities & Financial Regulation': {
    badge: 'bg-violet-500/20 text-violet-600 border border-violet-500/40',
    solid: 'bg-violet-600 text-white border border-violet-400/50',
    dot: 'bg-violet-500',
    card: '!bg-violet-500/[0.14] !border-violet-500/45 hover:!border-violet-500/75',
  },
  'Criminal Justice & Due Process': {
    badge: 'bg-red-500/20 text-red-600 border border-red-500/40',
    solid: 'bg-red-600 text-white border border-red-400/50',
    dot: 'bg-red-500',
    card: '!bg-red-500/[0.14] !border-red-500/45 hover:!border-red-500/75',
  },
  'Intellectual Property & Patent Law': {
    badge: 'bg-purple-500/20 text-purple-600 border border-purple-500/40',
    solid: 'bg-purple-600 text-white border border-purple-400/50',
    dot: 'bg-purple-500',
    card: '!bg-purple-500/[0.14] !border-purple-500/45 hover:!border-purple-500/75',
  },
  'International Sovereignty & Arbitration': {
    badge: 'bg-sky-500/20 text-sky-600 border border-sky-500/40',
    solid: 'bg-sky-600 text-white border border-sky-400/50',
    dot: 'bg-sky-500',
    card: '!bg-sky-500/[0.14] !border-sky-500/45 hover:!border-sky-500/75',
  },
  'Labor & Employment Rights': {
    badge: 'bg-orange-500/20 text-orange-600 border border-orange-500/40',
    solid: 'bg-orange-600 text-white border border-orange-400/50',
    dot: 'bg-orange-500',
    card: '!bg-orange-500/[0.14] !border-orange-500/45 hover:!border-orange-500/75',
  },
  'Healthcare & Bioethics': {
    badge: 'bg-teal-500/20 text-teal-600 border border-teal-500/40',
    solid: 'bg-teal-600 text-white border border-teal-400/50',
    dot: 'bg-teal-500',
    card: '!bg-teal-500/[0.14] !border-teal-500/45 hover:!border-teal-500/75',
  },
  'Free Speech, Defamation & Media Law': {
    badge: 'bg-lime-500/20 text-lime-700 border border-lime-500/40',
    solid: 'bg-lime-600 text-white border border-lime-400/50',
    dot: 'bg-lime-500',
    card: '!bg-lime-500/[0.14] !border-lime-500/45 hover:!border-lime-500/75',
  },
};

const DEFAULT_STYLE = {
  badge: 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--pill-border)]',
  solid: 'bg-[#6A3483] text-white border border-[#F2B84B]/40',
  dot: 'bg-[#6A3483]',
  card: '',
};

export function getShortCategoryLabel(category) {
  if (!category) return '';
  return SHORT_LEGAL_CATEGORIES[category] || category;
}

export function getCategoryStyle(category) {
  if (!category) return DEFAULT_STYLE;
  return LEGAL_CATEGORY_COLORS[category] || DEFAULT_STYLE;
}
