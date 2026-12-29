import mascotRef from "../assets/home/mascot-ref.png";

/** Reference robot artwork, kept at its native size and animated as a live figure. */
export default function HomeMascot({
  size = 160,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const width = Math.min(182, Math.round(size * 1.05));
  return (
    <img
      src={mascotRef}
      alt=""
      draggable={false}
      width={182}
      height={174}
      className={`home-mascot home-mascot-body object-contain ${className}`}
      style={{ width, height: "auto" }}
      aria-hidden
    />
  );
}
