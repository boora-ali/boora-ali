import {
  Suspense,
  lazy,
  type ComponentType,
  type ReactNode,
} from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import type { DotLottieReactProps } from "@lottiefiles/dotlottie-react";
import emptyPlacesAnimation from "../../assets/lottie/empty-places.json?url";
import emptyVisitsAnimation from "../../assets/lottie/empty-visits.json?url";
import loginPinAnimation from "../../assets/lottie/login-pin.json?url";
import mapResolvingAnimation from "../../assets/lottie/map-resolving.json?url";
import photoUploadingAnimation from "../../assets/lottie/photo-uploading.json?url";
import dotLottieWasmUrl from "@lottiefiles/dotlottie-web/dotlottie-player.wasm?url";

const DotLottieReact = lazy(async () => {
  const module = await import("@lottiefiles/dotlottie-react");
  module.setWasmUrl(dotLottieWasmUrl);
  return { default: module.DotLottieReact as ComponentType<DotLottieReactProps> };
});

const animations = {
  "empty-places": emptyPlacesAnimation,
  "empty-visits": emptyVisitsAnimation,
  "login-pin": loginPinAnimation,
  "map-resolving": mapResolvingAnimation,
  "photo-uploading": photoUploadingAnimation,
} as const;

export type LottieStateName = keyof typeof animations;

type Props = {
  animation: LottieStateName;
  label: string;
  fallback?: ReactNode;
  className?: string;
};

function StaticFallback({
  label,
  fallback,
  className,
}: {
  label: string;
  fallback: ReactNode;
  className: string;
}) {
  const fallbackClassName =
    typeof fallback === "string"
      ? `${className} flex items-center justify-center text-5xl opacity-30`
      : className;

  return (
    <div aria-label={label} role="img" className={fallbackClassName}>
      {fallback}
    </div>
  );
}

export function LottieState({
  animation,
  label,
  fallback = "🍽",
  className = "h-28 w-28",
}: Props) {
  const prefersReducedMotion = useReducedMotion();

  // Decorative only (calm mode hides [data-decorative]); plays once, never loops.
  if (prefersReducedMotion) {
    return (
      <div data-decorative className="contents">
        <StaticFallback label={label} fallback={fallback} className={className} />
      </div>
    );
  }

  return (
    <div data-decorative className="contents">
      <Suspense fallback={<StaticFallback label={label} fallback={fallback} className={className} />}>
        <DotLottieReact
          src={animations[animation]}
          autoplay
          loop={false}
          backgroundColor="transparent"
          aria-label={label}
          role="img"
          className={className}
        />
      </Suspense>
    </div>
  );
}
