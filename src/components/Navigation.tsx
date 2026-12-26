import { Clock3, House, Thermometer, CloudSun, Cctv } from "lucide-react";

const destinations = {
  Ambient: Clock3,
  Home: House,
  Climate: Thermometer,
  Weather: CloudSun,
  Security: Cctv,
};
export const pages = Object.keys(destinations);
export const rotatingPages = pages.filter((page) => page !== "Security");
type Props = { page: string; go: (page: string) => void };
export function PageButtons({ page, go }: Props) {
  return Object.entries(destinations).map(([name, Icon]) => (
    <button
      key={name}
      aria-label={name}
      aria-pressed={name === page}
      onClick={() => go(name)}
    >
      <Icon />
      <span>{name}</span>
    </button>
  ));
}
export function Navigation({ page, go }: Props) {
  return (
    <footer>
      <nav>
        <PageButtons page={page} go={go} />
      </nav>
      <button
        className="dots"
        aria-label="Navigation"
        onClick={() => go("Navigation")}
      >
        {pages.map((name) => (
          <i key={name} className={page === name ? "active" : ""} />
        ))}
      </button>
    </footer>
  );
}
