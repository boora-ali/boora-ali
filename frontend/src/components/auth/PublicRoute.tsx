import type { ReactElement } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../../contexts/useAuth";
import { getCachedDiscoveryConfig } from "../../hooks/useDiscovery";
import { LoadingState } from "../ui/LoadingState";

export function PublicRoute({ children }: { children: ReactElement }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen p-4">
        <LoadingState />
      </div>
    );
  }

  if (user) {
    const enabled = getCachedDiscoveryConfig()?.enabled ?? false;
    return <Navigate to={enabled ? "/descobrir" : "/places"} replace />;
  }

  return children;
}
