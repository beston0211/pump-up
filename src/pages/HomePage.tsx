import { Link } from "react-router-dom";
import Screen from "../components/Screen";
import Mascot from "../components/Mascot";
import { brand } from "../brand";
import { useOnline } from "../lib/outbox";
import { insights } from "../lib/insights";

export default function HomePage() {
  const online = useOnline();
  const all = insights.scopes[0].total;
  const places = insights.scopes.filter((s) => s.kind === "community").length;

  return (
    <Screen tone="tomato" left={brand.appName} right={online ? "● Online" : "○ Offline"}>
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

      <nav className="sheet" aria-label="Main">
        <Link to="/clinic" className="li hot">
          Clinic read-out <span>→</span>
        </Link>
        <Link to="/worked" className="li">
          Did it work? <span>→</span>
        </Link>
        <Link to="/ask" className="li">
          {brand.ask} the data <span>→</span>
        </Link>
        <Link to="/data" className="li">
          Data <span>→</span>
        </Link>
      </nav>
    </Screen>
  );
}
