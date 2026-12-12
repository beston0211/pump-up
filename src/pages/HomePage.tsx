import Screen from "../components/Screen";
import Mascot from "../components/Mascot";
import { useOnline } from "../lib/outbox";
import { insights } from "../lib/insights";

export default function HomePage() {
  const online = useOnline();
  const all = insights.scopes[0].total;
  const places = insights.scopes.filter((s) => s.kind === "community").length;

  return (
    <Screen tone="tomato">
      <div className="flood">
        <h1 className="mega">
          G'day.
        </h1>
        <p className="sub">
          {all.tests.toLocaleString()} Strep A tests.
          <br />
          {places} communities.
        </p>
        <div className="pip pip-big">
          <Mascot mood={online ? "happy" : "sleepy"} size={300} />
        </div>
      </div>

    </Screen>
  );
}
