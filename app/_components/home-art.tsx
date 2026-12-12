import { useTranslations } from "next-intl";

/** Where each accessory sits on a head. */
const PROP_Y = { "cat-ears": 0, glasses: 25, "party-hat": -32 } as const;

type SeatProps = {
  x: number;
  y: number;
  tone: string;
  prop: keyof typeof PROP_Y;
  mood: "smile" | "wow";
};

/** A friend in their place on the page, wearing something from the booth. */
function Seat({ x, y, tone, prop, mood }: SeatProps) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="150" height="130" rx="18" className="fill-sticker" />
      <rect x="7" y="7" width="136" height="116" rx="12" className={tone} />
      <path d="M33 123q0-32 42-32t42 32z" className="fill-sticker" />
      <circle cx="75" cy="68" r="30" className="fill-sticker" />
      <g className="fill-strip-light-ink">
        <circle cx="64" cy="65" r="3.6" />
        <circle cx="86" cy="65" r="3.6" />
        {mood === "smile" ? (
          <path d="M62 75q13 14 26 0z" />
        ) : (
          <ellipse cx="75" cy="80" rx="6" ry="7" />
        )}
      </g>
      <image href={`/effects/${prop}.svg`} x="36" y={PROP_Y[prop]} width="78" height="78" />
    </g>
  );
}

/** The home page's picture: a strip with four slots, three taken and one still to come. */
export function HomeArt({ className }: { className?: string }) {
  const t = useTranslations("shell.home.art");
  return (
    <svg viewBox="-40 0 480 410" role="img" aria-label={t("label")} className={className}>
      <g className="animate-float-a motion-reduce:animate-none">
        <g transform="translate(-34 40) rotate(-9)">
          <rect
            width="56"
            height="130"
            rx="10"
            className="fill-card stroke-foreground"
            strokeWidth="3"
          />
          <rect x="7" y="8" width="42" height="32" rx="5" className="fill-mint" />
          <rect x="7" y="46" width="42" height="32" rx="5" className="fill-primary" />
          <rect x="7" y="84" width="42" height="32" rx="5" className="fill-violet-soft" />
        </g>
      </g>
      <g className="animate-float-b motion-reduce:animate-none">
        <g transform="translate(386 230) rotate(8)">
          <rect
            width="56"
            height="120"
            rx="10"
            className="fill-mango-soft stroke-foreground"
            strokeWidth="3"
          />
          <rect x="7" y="8" width="42" height="42" rx="5" className="fill-card" />
          <rect x="7" y="58" width="42" height="42" rx="5" className="fill-cobalt-soft" />
        </g>
      </g>
      <rect x="24" y="14" width="360" height="394" rx="14" className="fill-foreground/10" />
      <rect x="20" y="8" width="360" height="394" rx="14" className="fill-strip-light-surface" />
      <text
        x="200"
        y="374"
        textAnchor="middle"
        fontSize="30"
        className="fill-strip-light-ink font-display"
      >
        {t("title")}
      </text>
      <Seat x={40} y={32} tone="fill-person-3" prop="cat-ears" mood="smile" />
      <Seat x={210} y={32} tone="fill-person-2" prop="glasses" mood="wow" />
      <Seat x={40} y={180} tone="fill-person-4" prop="party-hat" mood="wow" />
      <g transform="translate(210 180)">
        <rect
          x="4"
          y="4"
          width="142"
          height="122"
          rx="16"
          fill="none"
          strokeWidth="5"
          strokeDasharray="13 11"
          className="stroke-person-1"
        />
        <text
          x="75"
          y="62"
          textAnchor="middle"
          fontSize="26"
          className="fill-person-1 font-display"
        >
          {t("waiting1")}
        </text>
        <text
          x="75"
          y="94"
          textAnchor="middle"
          fontSize="26"
          className="fill-person-1 font-display"
        >
          {t("waiting2")}
        </text>
      </g>
    </svg>
  );
}
