// Squarified treemap layout (Bruls, Huizing, van Wijk): areas proportional to values, with
// tiles kept as close to square as possible so they can be compared and labelled.

export interface Rect<T> {
  item: T;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const squarify = <T extends { value: number }>(
  items: T[],
  width: number,
  height: number,
): Rect<T>[] => {
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, i) => s + i.value, 0);
  const scale = total > 0 ? (width * height) / total : 0;
  const out: Rect<T>[] = [];
  let x = 0;
  let y = 0;
  let w = width;
  let h = height;
  let start = 0;

  // Worst aspect ratio of a row laid along a side of length `side`.
  const worst = (areas: number[], side: number) => {
    const sum = areas.reduce((a, b) => a + b, 0);
    const square = sum * sum;
    return Math.max(
      (side * side * Math.max(...areas)) / square,
      square / (side * side * Math.min(...areas)),
    );
  };

  while (start < sorted.length) {
    const side = Math.min(w, h);
    const row = [sorted[start].value * scale];
    let end = start + 1;
    while (end < sorted.length) {
      const next = sorted[end].value * scale;
      if (worst([...row, next], side) > worst(row, side)) break;
      row.push(next);
      end += 1;
    }
    const thickness = row.reduce((a, b) => a + b, 0) / side;
    let offset = 0;
    row.forEach((area, i) => {
      const length = area / thickness;
      const item = sorted[start + i];
      // The row fills the shorter side of what is left.
      if (w >= h) out.push({ item, x, y: y + offset, width: thickness, height: length });
      else out.push({ item, x: x + offset, y, width: length, height: thickness });
      offset += length;
    });
    if (w >= h) {
      x += thickness;
      w -= thickness;
    } else {
      y += thickness;
      h -= thickness;
    }
    start = end;
  }
  return out;
};
