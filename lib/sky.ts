// The sky follows each person's own clock: night, first light, sunrise, day, golden hour, sunset, dusk.

type Rgb = number[];
export type Sky = {
  top: Rgb; mid: Rgb; low: Rgb;
  /** How high the sun is: 0 below the hills, 1 fully up. */
  sun: number;
  sunColor: Rgb;
  /** How much night there is: stars, the moon and shooting stars. */
  night: number;
  hillBack: Rgb; hillMid: Rgb;
  /** How many campus windows are lit. */
  lights: number;
  cloud: Rgb;
  birds: number;
  /** The page background behind every screen, top to bottom. */
  base: [Rgb, Rgb, Rgb, Rgb];
  aurora: number;
};

const NIGHT: Sky = {
  top: [10, 14, 42], mid: [39, 44, 100], low: [112, 74, 122], sun: 0, sunColor: [255, 226, 160], night: 1,
  hillBack: [52, 44, 104], hillMid: [30, 30, 78], lights: 0.95, cloud: [92, 82, 150], birds: 0,
  base: [[20, 26, 74], [29, 22, 82], [12, 17, 48], [46, 22, 66]], aurora: 1,
};
const FIRST_LIGHT: Sky = {
  top: [20, 28, 78], mid: [70, 66, 136], low: [222, 120, 116], sun: 0.25, sunColor: [255, 214, 150], night: 0.5,
  hillBack: [80, 60, 118], hillMid: [50, 42, 94], lights: 0.6, cloud: [180, 120, 160], birds: 0,
  base: [[28, 30, 84], [52, 30, 92], [22, 20, 60], [92, 44, 70]], aurora: 0.7,
};
const SUNRISE: Sky = {
  top: [30, 62, 128], mid: [120, 96, 152], low: [255, 170, 110], sun: 0.65, sunColor: [255, 222, 150], night: 0.05,
  hillBack: [112, 78, 132], hillMid: [70, 56, 110], lights: 0.15, cloud: [255, 176, 150], birds: 1,
  base: [[30, 52, 110], [70, 50, 120], [28, 30, 72], [110, 58, 70]], aurora: 0.4,
};
const DAY: Sky = {
  top: [36, 104, 196], mid: [86, 152, 222], low: [176, 214, 238], sun: 1, sunColor: [255, 246, 214], night: 0,
  hillBack: [86, 110, 160], hillMid: [58, 78, 130], lights: 0, cloud: [255, 255, 255], birds: 1,
  base: [[28, 72, 140], [30, 58, 124], [18, 36, 84], [40, 62, 118]], aurora: 0.15,
};
const GOLDEN: Sky = {
  top: [52, 92, 168], mid: [150, 140, 190], low: [255, 184, 120], sun: 0.55, sunColor: [255, 214, 140], night: 0,
  hillBack: [120, 84, 130], hillMid: [76, 58, 108], lights: 0.1, cloud: [255, 190, 160], birds: 1,
  base: [[34, 52, 118], [80, 50, 120], [30, 28, 74], [120, 62, 70]], aurora: 0.3,
};
const SUNSET: Sky = {
  top: [44, 46, 120], mid: [168, 86, 140], low: [255, 128, 92], sun: 0.2, sunColor: [255, 170, 110], night: 0.1,
  hillBack: [100, 56, 112], hillMid: [60, 38, 92], lights: 0.4, cloud: [255, 140, 150], birds: 0.6,
  base: [[30, 30, 96], [86, 36, 104], [26, 20, 64], [128, 50, 64]], aurora: 0.6,
};
const DUSK: Sky = {
  top: [22, 24, 70], mid: [74, 52, 120], low: [196, 96, 120], sun: 0, sunColor: [255, 170, 110], night: 0.6,
  hillBack: [64, 48, 108], hillMid: [38, 32, 84], lights: 0.85, cloud: [130, 90, 150], birds: 0,
  base: [[24, 28, 80], [50, 28, 90], [18, 18, 56], [80, 36, 70]], aurora: 0.9,
};

/** Hour of the day (0 to 24) at which each sky is reached. */
const STOPS: [number, Sky][] = [
  [0, NIGHT], [4.75, NIGHT], [6, FIRST_LIGHT], [7, SUNRISE], [9, DAY], [16, DAY],
  [17.75, GOLDEN], [19, SUNSET], [20.25, DUSK], [21.5, NIGHT], [24, NIGHT],
];

const lerp = (a: Rgb, b: Rgb, t: number) => a.map((v, n) => Math.round(v + (b[n] - v) * t));
const mix = (a: Sky, b: Sky, t: number): Sky => {
  const num = (x: number, y: number) => x + (y - x) * t;
  return {
    top: lerp(a.top, b.top, t), mid: lerp(a.mid, b.mid, t), low: lerp(a.low, b.low, t),
    sun: num(a.sun, b.sun), sunColor: lerp(a.sunColor, b.sunColor, t), night: num(a.night, b.night),
    hillBack: lerp(a.hillBack, b.hillBack, t), hillMid: lerp(a.hillMid, b.hillMid, t), lights: num(a.lights, b.lights),
    cloud: lerp(a.cloud, b.cloud, t), birds: num(a.birds, b.birds),
    base: a.base.map((c, i) => lerp(c, b.base[i], t)) as Sky["base"], aurora: num(a.aurora, b.aurora),
  };
};

/** The sky at a local hour, e.g. 7.5 for half past seven in the morning. */
export function skyAt(hour: number): Sky {
  const h = ((hour % 24) + 24) % 24;
  const i = STOPS.findLastIndex(([at]) => at <= h);
  const [a, from] = STOPS[i], [b, to] = STOPS[Math.min(i + 1, STOPS.length - 1)];
  return mix(from, to, b === a ? 0 : (h - a) / (b - a));
}

export const rgb = (c: Rgb, alpha = 1) => `rgb(${c.join(" ")} / ${alpha})`;
