import { useTranslations } from "next-intl";
import { cn } from "@/core/ui";

/** The home hero: an instant camera printing a photo, two strips floating beside it. */
export function HomeArt({ className }: { className?: string }) {
  const t = useTranslations("shell.home.art");
  return (
    <figure
      data-slot="home-art"
      className={cn(
        "overflow-hidden rounded-2xl border-2 border-border-control bg-card",
        className,
      )}
    >
      <div className="flex items-center justify-center border-b-2 border-border-control bg-accent p-4">
        <svg viewBox="0 0 420 300" role="img" aria-label={t("label")} className="w-full">
          <circle cx="210" cy="155" r="118" className="fill-mango-soft" />
          <circle cx="332" cy="72" r="30" className="fill-mint-soft" />
          <g className="animate-float-a motion-reduce:animate-none">
            <g transform="translate(28 42) rotate(-9)" className="stroke-foreground">
              <rect width="74" height="170" rx="12" strokeWidth="3" className="fill-card" />
              <rect
                x="9"
                y="10"
                width="56"
                height="42"
                rx="6"
                strokeWidth="2.2"
                className="fill-mint"
              />
              <rect
                x="9"
                y="60"
                width="56"
                height="42"
                rx="6"
                strokeWidth="2.2"
                className="fill-person-2"
              />
              <rect
                x="9"
                y="110"
                width="56"
                height="42"
                rx="6"
                strokeWidth="2.2"
                className="fill-person-4"
              />
            </g>
          </g>
          <g className="animate-float-b motion-reduce:animate-none">
            <g transform="translate(318 66) rotate(8)" className="stroke-foreground">
              <rect width="76" height="156" rx="12" strokeWidth="3" className="fill-sun" />
              <rect
                x="9"
                y="10"
                width="58"
                height="56"
                rx="6"
                strokeWidth="2.2"
                className="fill-card"
              />
              <rect
                x="9"
                y="74"
                width="58"
                height="56"
                rx="6"
                strokeWidth="2.2"
                className="fill-cobalt"
              />
            </g>
          </g>
          <g transform="translate(114 62)" className="stroke-foreground">
            <rect
              x="24"
              y="-12"
              width="32"
              height="16"
              rx="5"
              strokeWidth="3"
              className="fill-cobalt"
            />
            <path
              d="M64 0 L75 -22 L117 -22 L128 0 Z"
              strokeWidth="3"
              strokeLinejoin="round"
              className="fill-sun"
            />
            <rect width="192" height="138" rx="24" strokeWidth="3.5" className="fill-primary" />
            <rect
              x="8"
              y="40"
              width="176"
              height="90"
              rx="18"
              strokeWidth="3"
              className="fill-card"
            />
            <rect x="12" y="70" width="168" height="9" className="fill-mint stroke-none" />
            <rect x="12" y="79" width="168" height="9" className="fill-sun stroke-none" />
            <rect x="12" y="88" width="168" height="9" className="fill-person-2 stroke-none" />
            <rect
              x="142"
              y="12"
              width="30"
              height="16"
              rx="5"
              strokeWidth="2.5"
              className="fill-sun"
            />
            <circle cx="96" cy="84" r="42" strokeWidth="3.5" className="fill-card" />
            <circle cx="96" cy="84" r="30" strokeWidth="3" className="fill-mint-deep" />
            <circle cx="96" cy="84" r="18" className="fill-foreground stroke-none" />
            <circle cx="96" cy="84" r="9" className="fill-person-4 stroke-none" />
            <circle cx="102" cy="77" r="4.5" className="fill-card stroke-none" />
            <rect
              x="46"
              y="134"
              width="100"
              height="68"
              rx="8"
              strokeWidth="3"
              className="fill-card"
            />
            <rect
              x="56"
              y="144"
              width="80"
              height="40"
              rx="5"
              strokeWidth="2.2"
              className="fill-sun"
            />
            <path
              d="M96 151 L100 160 L109 160 L102 166 L104 175 L96 169 L88 175 L90 166 L83 160 L92 160 Z"
              strokeWidth="2"
              className="fill-card"
            />
          </g>
        </svg>
      </div>
      <figcaption className="px-4 py-3">
        <p className="font-display text-lg">{t("title")}</p>
        <p className="text-sm text-muted-foreground">
          {t("waiting1")} {t("waiting2")}
        </p>
      </figcaption>
    </figure>
  );
}
