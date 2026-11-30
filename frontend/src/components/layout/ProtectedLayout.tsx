import { type ReactNode } from "react";
import { AccountMenu } from "./AccountMenu";
import { BottomNav } from "./BottomNav";
import { TopNav } from "./TopNav";
import { Footer } from "./Footer";
import { TermsAcceptModal } from "../auth/TermsAcceptModal";
import { useAuth } from "../../contexts/useAuth";

export function ProtectedLayout({ children }: { children: ReactNode }) {
  const { user, refreshUser } = useAuth();
  const needsTerms = user !== null && user.terms_accepted_at === null;

  return (
    <div className="min-h-screen flex flex-col pt-16 pb-20 md:pt-0 md:pb-0">
      <TopNav />
      <div className="md:hidden">
        <AccountMenu />
      </div>
      <div className="flex-1">
        {children}
      </div>
      <Footer />
      <BottomNav />
      {needsTerms && (
        <TermsAcceptModal onAccepted={refreshUser} />
      )}
    </div>
  );
}
