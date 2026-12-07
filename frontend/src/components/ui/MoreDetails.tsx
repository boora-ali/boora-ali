import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp } from "lucide-react";

type MoreDetailsProps = {
  /** Stable id; the open state is remembered in localStorage["disclosure:" + id]. */
  id: string;
  /** Button text. Defaults to t("form.moreDetails"). */
  label?: string;
  /** Forces the content open (e.g. a validation error inside it) without changing the remembered state. */
  forceOpen?: boolean;
  /** When false, starts closed and does not touch localStorage (e.g. repeated rows). Default true. */
  remember?: boolean;
  children: ReactNode;
};

const storageKey = (id: string) => `disclosure:${id}`;

function readOpen(id: string): boolean {
  try {
    return localStorage.getItem(storageKey(id)) === "1";
  } catch {
    return false;
  }
}

/** Collapsed-by-default disclosure. Children are not mounted while closed. */
export function MoreDetails({ id, label, forceOpen = false, remember = true, children }: MoreDetailsProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(() => (remember ? readOpen(id) : false));
  const contentId = useId();
  const expanded = open || forceOpen;
  const Icon = expanded ? ChevronUp : ChevronDown;

  function toggle() {
    const next = !expanded;
    if (!remember) {
      setOpen(next);
      return;
    }
    try {
      localStorage.setItem(storageKey(id), next ? "1" : "0");
    } catch {
      /* storage unavailable: state still works for this visit */
    }
    setOpen(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={toggle}
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-md px-1 text-sm font-medium text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {label ?? t("form.moreDetails")}
      </button>
      {expanded && (
        <div id={contentId} className="flex flex-col gap-4">
          {children}
        </div>
      )}
    </div>
  );
}
