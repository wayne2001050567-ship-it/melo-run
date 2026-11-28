export const SCALES = {
  C: ["C", "D", "E", "F", "G", "A", "B"],
  Db: ["Db", "Eb", "F", "Gb", "Ab", "Bb", "C"],
  D: ["D", "E", "F#", "G", "A", "B", "C#"],
  Eb: ["Eb", "F", "G", "Ab", "Bb", "C", "D"],
  E: ["E", "F#", "G#", "A", "B", "C#", "D#"],
  F: ["F", "G", "A", "Bb", "C", "D", "E"],
  "F#": ["F#", "G#", "A#", "B", "C#", "D#", "E#"],
  G: ["G", "A", "B", "C", "D", "E", "F#"],
  Ab: ["Ab", "Bb", "C", "Db", "Eb", "F", "G"],
  A: ["A", "B", "C#", "D", "E", "F#", "G#"],
  Bb: ["Bb", "C", "D", "Eb", "F", "G", "A"],
  B: ["B", "C#", "D#", "E", "F#", "G#", "A#"],
};
export const KEYS = Object.keys(SCALES);
export const pretty = (s) => s.replaceAll("b", "♭").replaceAll("#", "♯");
export function shuffle(a, rng = Math.random) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const noteDegree = {
  id: "note-degree",
  generate({ keys, previous, rng = Math.random }) {
    const pool = keys
      .flatMap((key) =>
        SCALES[key].map((note, i) => ({
          key,
          note,
          answer: i + 1,
          id: `${key}:${note}`,
        })),
      )
      .filter((q) => q.id !== previous?.id);
    const q = pool[Math.floor(rng() * pool.length)];
    const wrong = shuffle(
      [1, 2, 3, 4, 5, 6, 7].filter((n) => n !== q.answer),
      rng,
    ).slice(0, 2);
    return { ...q, options: shuffle([q.answer, ...wrong], rng), type: this.id };
  },
};
export const QUESTION_TYPES = { "note-degree": noteDegree };
