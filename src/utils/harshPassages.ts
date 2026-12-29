/**
 * Detects homilies that contain harsh polemical language about Jews, so the
 * commentary sheet can show a short, respectful context note.
 *
 * A passage counts when a negative epithet (e.g. "shameless", "madness",
 * "obstinacy") appears within a few words of "Jew", "Jews", or "Jewish".
 */
const NEGATIVE = new Set([
  'wretched', 'miserable', 'shameless', 'shamelessness', 'shamelessly',
  'impudent', 'impudence', 'obstinate', 'obstinacy', 'stiff-necked',
  'bloodthirsty', 'ungrateful', 'madness', 'dogs',
]);

export function hasHarshPassageAboutJews(text: string): boolean {
  const words = (text.toLowerCase().match(/[a-z][a-z-]*/g) ?? []) as string[];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w !== 'jew' && w !== 'jews' && w !== 'jewish') continue;
    for (let j = Math.max(0, i - 4); j <= Math.min(words.length - 1, i + 4); j++) {
      if (NEGATIVE.has(words[j])) return true;
    }
  }
  return false;
}

export const HARSH_PASSAGE_NOTE =
  'This homily contains harsh language about Jews, reflecting polemics of its time. ' +
  'The Orthodox Church rejects contempt or hostility toward the Jewish people, ' +
  'and these passages should be read in that light.';
