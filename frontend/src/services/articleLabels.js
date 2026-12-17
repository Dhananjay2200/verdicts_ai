export function articleLabels(article = {}) {
  const known = value => typeof value === 'string' && value.trim() && !/^(?:court not specified|court of record|unknown|n\/a|not specified|unspecified|-|\u2014)$/i.test(value.trim());
  const stored = [article.court, article.court_name].find(known);
  const title = article.title || '';
  const inferred = title.match(/\b(?:Supreme Court|High Court|Court of Appeals|District Court|Constitutional Court|Court of Justice|Federal Court|Family Court|Commercial Court|Tribunal)\b/i)?.[0];
  const court = stored || (inferred && !/\b(?:guide|explainer|versus|vs\.?)\b/i.test(title) ? inferred : undefined);
  const category = (article.articleCategory === undefined ? article.category : article.articleCategory)?.trim();
  return { stored, court, category };
}

export function categoryLine(article) {
  const { category, court } = articleLabels(article || {});
  return [category, court].filter(Boolean).join(' \u00b7 ') || 'Uncategorized';
}
