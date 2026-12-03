import { Link, useNavigate, type LinkProps } from "react-router";
import { useUnsavedChangesGuard } from "../../contexts/unsaved-changes";

/** A Link that asks before leaving a form with unsaved changes. */
export function GuardedLink({ to, onClick, ...rest }: LinkProps) {
  const navigate = useNavigate();
  const { requestLeave, hasUnsavedChanges } = useUnsavedChangesGuard();

  return (
    <Link
      to={to}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !hasUnsavedChanges()) return;
        event.preventDefault();
        requestLeave(() => navigate(to));
      }}
      {...rest}
    />
  );
}
