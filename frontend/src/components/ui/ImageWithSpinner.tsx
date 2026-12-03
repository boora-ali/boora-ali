import { useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { AuthImage } from "./AuthImage";

type Props = ImgHTMLAttributes<HTMLImageElement> & {
  wrapperClassName?: string;
  spinnerClassName?: string;
  fallback?: ReactNode;
};

export function ImageWithSpinner({
  src,
  alt,
  loading = "eager",
  wrapperClassName = "relative block overflow-hidden",
  spinnerClassName = "",
  fallback = null,
  onLoad,
  onError,
  ...props
}: Props) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  if (!src) {
    return fallback ? <div className={wrapperClassName}>{fallback}</div> : null;
  }
  const loaded = loadedSrc === src;

  return (
    <div className={wrapperClassName}>
      <AuthImage
        src={src}
        alt={alt}
        loading={loading}
        {...props}
        onLoad={(event) => {
          setLoadedSrc(src);
          onLoad?.(event);
        }}
        onError={(event) => {
          setLoadedSrc(src);
          onError?.(event);
        }}
      />
      {!loaded && (
        <div
          role="status"
          aria-label="Carregando imagem"
          className={`pointer-events-none absolute inset-0 bg-secondary motion-safe:skeleton-shimmer ${spinnerClassName}`}
        />
      )}
    </div>
  );
}
