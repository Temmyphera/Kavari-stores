export default function LineChart({ points = [], height = 140, stroke = "#D8A857" }) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const padding = 12;
  const width = 320;
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;

  const coords = points.map((v, i) => {
    const x = padding + (i / Math.max(points.length - 1, 1)) * innerW;
    const y = padding + (1 - (v - min) / Math.max(max - min, 1e-6)) * innerH;
    return `${x},${y}`;
  });

  const areaPath = coords.length
    ? `M${coords[0]} L${coords.slice(1).join(" L ")} L ${padding + innerW},${padding + innerH} L ${padding},${padding + innerH} Z`
    : "";

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ width: "100%", height }}>
      <defs>
        <linearGradient id="g1" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.12" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {areaPath && <path d={areaPath} fill="url(#g1)" stroke="none" />}
      {coords.length > 0 && <polyline fill="none" stroke={stroke} strokeWidth="2.5" points={coords.join(" ")} />}
      <g stroke="#eee" strokeWidth="1">
        <line x1={padding} x2={padding + innerW} y1={padding} y2={padding} />
        <line x1={padding} x2={padding + innerW} y1={padding + innerH / 2} y2={padding + innerH / 2} />
        <line x1={padding} x2={padding + innerW} y1={padding + innerH} y2={padding + innerH} />
      </g>
    </svg>
  );
}
