type IconProps = { className?: string }

export function HomeIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 3.2 3.4 10.4c-.5.4-.2 1.2.4 1.2H6v7.2c0 .7.5 1.2 1.2 1.2h3.1v-5.2h3.4V20h3.1c.7 0 1.2-.5 1.2-1.2v-7.2h2.2c.6 0 .9-.8.4-1.2L12 3.2Z"
      />
    </svg>
  )
}

export function PlusIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  )
}

export function BookmarkIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-3.4L6 20V5.5a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ClockIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M12 7.4v4.8l3.3 1.9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

export function ChartIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 19V12M12 19V8M18 19V5" fill="none" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" />
    </svg>
  )
}

export function GearIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
      />
      <path
        d="M12 3.2 13.1 5a7.2 7.2 0 0 1 1.7.7l2-.6 1.6 1.6-.6 2c.3.5.6 1.1.7 1.7l1.8 1.1v2.2l-1.8 1.1c-.1.6-.4 1.2-.7 1.7l.6 2-1.6 1.6-2-.6a7.2 7.2 0 0 1-1.7.7L12 20.8 10.9 19a7.2 7.2 0 0 1-1.7-.7l-2 .6-1.6-1.6.6-2a7.2 7.2 0 0 1-.7-1.7L3.7 12.5v-2.2l1.8-1.1c.1-.6.4-1.2.7-1.7l-.6-2L7.2 5.9l2 .6A7.2 7.2 0 0 1 10.9 5L12 3.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function FolderIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M4.5 10c0-1.4 1-2.5 2.4-2.5h5.4l2.4 2.6h10.4c1.4 0 2.4 1.1 2.4 2.5v10.2c0 1.4-1 2.5-2.4 2.5H6.9c-1.4 0-2.4-1.1-2.4-2.5V10Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PixelGlyph({ rows, className }: { rows: string[]; className?: string }) {
  const w = Math.max(...rows.map((row) => row.length))
  const h = rows.length
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill="currentColor" /> : null,
        ),
      )}
    </svg>
  )
}

export function SparkIcon({ className }: IconProps) {
  return (
    <PixelGlyph
      className={className}
      rows={[
        "....#....",
        "....#....",
        ".#..#..#.",
        "..#####..",
        "#########",
        "..#####..",
        ".#..#..#.",
        "....#....",
        "....#....",
      ]}
    />
  )
}

export function WrenchIcon({ className }: IconProps) {
  return (
    <PixelGlyph
      className={className}
      rows={[
        ".##...##.",
        "###...###",
        ".###.###.",
        "...###...",
        "...##....",
        "..##.....",
        ".##......",
        "###......",
        ".#.......",
      ]}
    />
  )
}

export function SearchIcon({ className }: IconProps) {
  return (
    <PixelGlyph
      className={className}
      rows={[
        "..####...",
        ".#....#..",
        "#......#.",
        "#......#.",
        "#......#.",
        ".#....#..",
        "..####.#.",
        ".......#.",
        "........#",
      ]}
    />
  )
}

export function SwapIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M11 6v20M11 6l-3.6 3.6M11 6l3.6 3.6M11 26l-3.6-3.6M11 26l3.6-3.6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 26V6M21 26l-3.6-3.6M21 26l3.6-3.6M21 6l-3.6 3.6M21 6l3.6 3.6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CodeIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M12.5 8 5 16l7.5 8M19.5 8 27 16l-7.5 8" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18.2 7.5 13.8 24.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  )
}

export function ArrowIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h12M13 6.5 18.5 12 13 17.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function PlayIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M4.2 2.6v10.8L13.4 8 4.2 2.6Z" />
    </svg>
  )
}

export function ChevronIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M9.8 3.4 5.2 8l4.6 4.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function FlaskIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M8.2 2.6h7.6v1.8h-1.3v4.3l4.3 8.2c.8 1.6-.3 3.5-2.1 3.5H7.3c-1.8 0-2.9-1.9-2.1-3.5l4.3-8.2V4.4H8.2V2.6Zm3.1 1.8v4.7l-1.5 2.9h4.4l-1.5-2.9V4.4h-1.4Z" />
    </svg>
  )
}
