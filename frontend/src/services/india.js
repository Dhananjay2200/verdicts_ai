import courts from '../../../app/services/india_courts.json';
export const states = Object.keys(courts);
const pattern = name => new RegExp('\\b' + name.replaceAll(' and ', '\\s*(?:and|&)\\s*') + '\\b', 'gi');
const mentions = (text, name) => pattern(name).test(text);
export function highCourt(a) {
  const text = [a.court, a.title].join(' ');
  return /\bhigh courts?\b/i.test(text) || Object.values(courts).some(c => mentions(text, c + ' HC'));
}
export function inState(a, state) {
  const text = [a.region, a.court, a.title].join(' ');
  const court = courts[state];
  if (states.includes(a.region)) return a.region === state;
  if (court && states.filter(s => courts[s] === court).length > 1) {
    const local = [court + ' High Court', 'High Court of ' + court, court + ' HC']
      .reduce((value, name) => value.replace(pattern(name), ''), text);
    return mentions(local, state);
  }
  if (mentions(text, state)) return true;
  return court && states.filter(s => courts[s] === court).length === 1 &&
    [court + ' High Court', 'High Court of ' + court, court + ' HC'].some(name => mentions(text, name));
}
