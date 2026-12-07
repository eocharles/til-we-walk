"use client";
import { daysBetween } from "@/lib/dates";
import { dawn, rgb, warm } from "@/lib/sky";
import { useApp } from "./context";
import { Horizon, Moon, nightness, ShootingStars, skyGradient, Stars } from "./Scene";

// A fine grain so flat colour feels like paper rather than plastic.
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="160" height="160" filter="url(#n)" opacity=".5"/></svg>',
)}")`;

const useDawn = () => {
  const { me, dayOf, today } = useApp();
  return dawn(daysBetween(today, dayOf(me.user_id)));
};

/** The moving sky behind every screen: aurora, stars and the campus skyline. */
export function Backdrop() {
  const p = useDawn();
  const night = nightness(p);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ background: `linear-gradient(170deg, #141a4a 0%, #1d1652 34%, #0c1130 62%, ${rgb(warm([46, 22, 66], [92, 44, 60], p))} 100%)` }}>
      <span className="aurora absolute -left-[30%] top-[4%] h-[40vh] w-[160%]"
        style={{ opacity: 0.55 + night * 0.45, background: "radial-gradient(ellipse 34% 46% at 28% 50%, rgb(64 224 200 / .32), transparent), radial-gradient(ellipse 30% 40% at 62% 42%, rgb(150 110 255 / .38), transparent)" }} />
      <span className="aurora aurora-slow absolute -left-[20%] top-[34%] h-[36vh] w-[150%]"
        style={{ background: `radial-gradient(ellipse 32% 44% at 40% 50%, rgb(255 110 180 / .24), transparent), radial-gradient(ellipse 28% 40% at 76% 45%, ${rgb(warm([255, 170, 110], [255, 196, 110], p), 0.18 + p * 0.14)}, transparent)` }} />
      <Stars opacity={0.5 + night * 0.4} />
      {night > 0.15 && <ShootingStars />}
      <Horizon p={p} className="absolute inset-x-0 bottom-0 block h-44 w-full opacity-80" front="#0a0e28" />
      <div className="absolute inset-0 opacity-[.07] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}

/** Screen title on its own patch of sky, with the hills underneath. */
export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  const p = useDawn();
  const night = nightness(p);
  return (
    <header className="relative -mx-4 overflow-hidden" style={{ background: skyGradient(p) }}>
      <Stars opacity={night} count={40} />
      <Moon opacity={night} className="right-6 top-[calc(1.4rem+env(safe-area-inset-top))] size-9" />
      <div className="relative px-5 pb-4 pt-[calc(1.6rem+env(safe-area-inset-top))]">
        <h1 className="text-[2.6rem] font-extrabold leading-none tracking-tight [overflow-wrap:anywhere]">{title}</h1>
        {children && <div className="mt-2 max-w-[22rem] text-white/90">{children}</div>}
      </div>
      <Horizon p={p} className="relative -mb-px block h-16 w-full" />
    </header>
  );
}
