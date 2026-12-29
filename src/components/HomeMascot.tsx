import mascotRef from "../assets/home/mascot-ref.png";

/** Reference robot on its cloud, bobbing as a live figure. */
export default function HomeMascot({
  size = 156,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const width = Math.round(size * (182 / 156));
  return (
    <span className={`home-mascot-wrap ${className}`}>
      <img
        src={mascotRef}
        alt=""
        draggable={false}
        width={182}
        height={174}
        className="home-mascot object-contain"
        style={{ width, height: "auto" }}
        aria-hidden
      />
    </span>
  );
}
