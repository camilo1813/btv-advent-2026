/* Match complete phrases within each line. All accents use the existing audio clock. */
export const accents = [
  [['V'], ['ORIGINAL']],
  [["PETER'S", 8.84], ['THIRUNINRAVUR', 8.97]],
  [['PRESENTS', 14.44, null, 'rise']],
  [['2026', 15.98], ['ADVENT IS NEW', 16.36, null, 'sequence']],
  [['EVERY YEAR'], ['ADVENT', 20.26]],
  [['DECORATE'], ['CAROL TEAM'], ['GIFTS', 27.0], ['CALENDARS', 27.25], ['TOGETHER'], ['CLOTHES'], ['DECORATIONS'], ['SAME']],
  [['DECEMBER'], ['CELEBRATION'], ['CHANGES'], ['DO WE?', 31.84, null, 'rise']],
  [['CHICKEN GRAVY', 34.43, 35.27, 'press'], ['MUTTON BIRIYANI?', 35.45, null, 'press']],
  [['HYMNS', 37.21], ['LYRICS?', 38.23, null, 'press']],
  [['04:30', 38.862, 40.26, 'press'], ['08:30', 40.26, null, 'press']],
  [['PROMISE']],
  [['CHRIST CALLED', 45.47, null, 'rise']],
  [['GENEROUS', 49.56, null, 'rise'], ['OFFERINGS', 50.08, null, 'rise'], ['INJUSTICE?'], ['ENOUGH?']],
  [['PHARISEES?', 57.49, null, 'press'], ['JUSTICE', 60.02, 60.39], ['MERCY', 60.38, 60.75], ['FAITHFULNESS', 60.74], ['WEIGHTIER']],
  [['THIS ADVENT'], ['BEYOND', 63.14], ['BEHIND THE SCENES', 66.46, null, 'press']],
  [['PETER', 69.03], ['STOOD FOR?']],
  [['TWO THOUSAND YEARS'], ['COUNCIL OF JERUSALEM', 75.43, null, 'sequence']],
  [['CHALLENGED', 78.70, null, 'rise']],
  [['CIRCUMCISION?'], ['OPPOSED']],
  [['PETER', 85.01], ['DARED', 85.44], ['QUESTION', 85.88, null, 'rise']],
  [['SALVATION', 87.42, 87.87], ['GRACE', 87.88, null, 'rise'], ['INHERITED BURDENS', 88.71, null, 'sequence'], ['FREEDOM', 89.72], ['CHALLENGE TRADITION', 90.35, null, 'sequence']],
  [["PETER'S NAME", 92.28], ['COURAGE?', 95.12, null, 'rise']],
  [['UNLIKELY FRIENDS'], ['STORM', 97.70, null, 'rise'], ['TWELVE'], ['CURIOSITY WITHOUT LIMITS', 101.30, null, 'sequence']],
  [['BORSCHE', 104.11, null, 'rise'], ['RUSTY ROBOT'], ['NEVER RUSTY IN THOUGHT', 107.82, null, 'sequence']],
  [['SHOULD LEAD'], ['MORE IMPORTANTLY'], ['SHOULD NOT', 113.61, null, 'rise']],
  [['RETHINK', 116.90], ['INHERITED', 117.63, null, 'rise']],
  [['TRADITIONS'], ['THINK', 119.52, null, 'rise']],
  [['CHANGE', 122.21], ['QUESTION', 122.43, null, 'rise']],
  [['PARTICIPATE', 124.48, null, 'rise']],
  [['ADVENT'], ['COMIC SERIES'], ['ONE PURPOSE', 127.63]],
  [['TRADITION TAKES PRECEDENCE', 129.24, null, 'sequence'], ['JUSTICE', 130.30, null, 'rise']],
  [['ADVENT'], ['COMIC SERIES']]
];

const wordKey = text => text.toUpperCase().replace(/[^\p{L}\p{N}:]+/gu, '');
const keys = phrase => phrase.trim().split(/\s+/).map(wordKey);
const score = accents.map(scene => scene.map(([phrase, from, until, mode = 'steady']) => ({
  terms: keys(phrase), from, until, mode
})));

export function accentWords(scene, words) {
  const tokens = words.map(wordKey);
  const matches = Array(tokens.length).fill(null);
  for (const accent of score[scene]) {
    const start = tokens.findIndex((token, index) => token === accent.terms[0] &&
      accent.terms.every((term, offset) => tokens[index + offset] === term));
    if (start < 0) continue;
    accent.terms.forEach((_, offset) => {
      matches[start + offset] = { ...accent, offset };
    });
  }
  return matches;
}
