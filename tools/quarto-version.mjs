/** Same minimum as MINIMUM in src-tauri/core/src/quarto.rs (PDF-01.AC11). */
export const MINIMUM = '2.0.56-nightly.20261229';

export function isSupported(text) {
  // A release has no nightly date and sorts after its own nightlies.
  const parse = (version) => {
    const match = /^(?:q2 \(quarto 2\) )?(\d+)\.(\d+)\.(\d+)(?:-nightly\.(\d+))?$/.exec(version.trim());
    return match && [...match.slice(1, 4), match[4] ?? Infinity].map(Number);
  };
  const [found, minimum] = [parse(text), parse(MINIMUM)];
  if (!found) return false;
  const i = found.findIndex((n, k) => n !== minimum[k]);
  return i === -1 || found[i] > minimum[i];
}
