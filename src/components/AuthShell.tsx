"use client";

import { useAuth } from "@/context/AuthContext";
import AuthModal from "@/components/AuthModal";
import UsernameModal from "@/components/UsernameModal";

export default function AuthShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    isAuthModalOpen,
    closeAuthModal,
    needsUsername,
    setNeedsUsername,
    refreshProfile,
  } = useAuth();

  const handleUsernameComplete = async () => {
    setNeedsUsername(false);
    await refreshProfile();
  };

  return (
    <>
      {children}
      {isAuthModalOpen && (
        <AuthModal
          onClose={closeAuthModal}
          onGuest={closeAuthModal}
        />
      )}
      {needsUsername && user && (
        <UsernameModal user={user} onComplete={handleUsernameComplete} />
      )}
    </>
  );
}
