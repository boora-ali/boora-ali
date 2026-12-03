import { CircleCheck, Info, OctagonX, TriangleAlert, Hourglass } from "lucide-react"
import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

/**
 * Calm toasts (spec: feedback-and-dialogs): one visible at a time, at least 4s,
 * fixed position, neutral surface, static icons (no spinner).
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const isDesktop =
    typeof window !== "undefined" && window.matchMedia?.("(min-width: 768px)").matches
  return (
    <Sonner
      theme="system"
      className="toaster group"
      position={isDesktop ? "top-right" : "bottom-center"}
      visibleToasts={1}
      duration={4000}
      closeButton
      offset={isDesktop ? 80 : 96}
      style={{ zIndex: 100 } as React.CSSProperties}
      icons={{
        success: <CircleCheck className="h-4 w-4 text-primary" />,
        info: <Info className="h-4 w-4 text-muted-foreground" />,
        warning: <TriangleAlert className="h-4 w-4 text-warning" />,
        error: <OctagonX className="h-4 w-4 text-destructive" />,
        loading: <Hourglass className="h-4 w-4 text-muted-foreground" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:rounded-lg group-[.toaster]:bg-surface group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-soft group-[.toaster]:text-base",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
