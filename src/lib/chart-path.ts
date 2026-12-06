/** Smooth SVG path through points (no overshoot). Points are [x, y]. */
export function smoothPath(pts: [number, number][]) {
    return pts
      .map(([x, y], i) => {
        if (i === 0) return `M ${x},${y}`;
        const [px, py] = pts[i - 1];
        const cx = (px + x) / 2;
        return `C ${cx},${py} ${cx},${y} ${x},${y}`;
      })
      .join(" ");
  }