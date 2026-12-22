/** Corner points of a box with all four corners cut at 45 degrees, `cut` px deep, inset by `inset` px. */
function chamferPoints(cut: number, inset = 0): string[] {
  // A line parallel to the outer cut, `inset` px inside it, meets the inset edges (sqrt2 - 1) * inset further in.
  const c = cut + inset * (Math.SQRT2 - 1);
  const near = (n: number) => `${n}px`;
  const far = (n: number) => `calc(100% - ${n}px)`;
  return [
    `${near(c)} ${near(inset)}`,
    `${far(c)} ${near(inset)}`,
    `${far(inset)} ${near(c)}`,
    `${far(inset)} ${far(c)}`,
    `${far(c)} ${far(inset)}`,
    `${near(c)} ${far(inset)}`,
    `${near(inset)} ${far(c)}`,
    `${near(inset)} ${near(c)}`,
  ];
}

/** `clip-path` value for a box with chamfered corners. */
export function chamferClip(cut: number): string {
  return `polygon(${chamferPoints(cut).join(', ')})`;
}

/**
 * `clip-path` value that keeps only a `width` px outline along a chamfered edge: the outer outline
 * and the inset one in a single even-odd polygon, so the middle is a hole. Paint the element with
 * the outline colour; a CSS border would be cut off at the corners.
 */
export function chamferOutlineClip(cut: number, width: number): string {
  const outer = chamferPoints(cut);
  const inner = chamferPoints(cut, width);
  return `polygon(evenodd, ${[...outer, outer[0], ...inner, inner[0]].join(', ')})`;
}
