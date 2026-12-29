import sky from "../../home-preview/src/assets/sky.png"

/** Full-page sky from the approved homepage. */
export default function HomeSky() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 bg-[#cfc8f8] bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${sky})` }}
      aria-hidden
    />
  )
}
