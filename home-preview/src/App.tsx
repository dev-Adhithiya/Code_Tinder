import HomeScreen, { defaultHomeData } from "./HomeScreen"

export default function App() {
  const still = new URLSearchParams(window.location.search).has("still")
  return <HomeScreen data={defaultHomeData} still={still} />
}
