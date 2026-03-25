"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import type { User, Session } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const FREE_NPCS = ["dr-thorne"];

interface Profile {
  username: string | null;
  is_admin: boolean;
  subscription_status: string;
  purchased_npcs: string[];
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  isSubscribed: boolean;
  purchasedNpcs: string[];
  vaultFragmentCount: number;
  isNpcUnlocked: (npcId: string) => boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  needsUsername: boolean;
  updateProfileUsername: (username: string) => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  profile: null,
  isAdmin: false,
  isSubscribed: false,
  purchasedNpcs: [],
  vaultFragmentCount: 0,
  isNpcUnlocked: (npcId) => FREE_NPCS.includes(npcId),
  signOut: async () => {},
  refreshProfile: async () => {},
  isLoading: true,
  isAuthModalOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
  needsUsername: false,
  updateProfileUsername: () => {},
});

async function fetchOrCreateProfile(
  userId: string
): Promise<Profile | null> {
  const { data } = await supabase
    .from("profiles")
    .select("username, is_admin, subscription_status, purchased_npcs")
    .eq("id", userId)
    .maybeSingle();

  if (!data) {
    await supabase.from("profiles").insert({ id: userId });
    return {
      username: null,
      is_admin: false,
      subscription_status: "free",
      purchased_npcs: [],
    };
  }

  return {
    username: data.username ?? null,
    is_admin: data.is_admin ?? false,
    subscription_status: data.subscription_status ?? "free",
    purchased_npcs: data.purchased_npcs ?? [],
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [vaultFragmentCount, setVaultFragmentCount] = useState(0);

  // showUsernameModal is explicit state, never derived.
  // It starts false and is only ever set to true after a confirmed profile fetch
  // that finds username missing. Once username is confirmed present, it is
  // permanently latched to false for the rest of the session via usernameConfirmed.
  const [showUsernameModal, setShowUsernameModal] = useState(false);

  // usernameConfirmed: latched to true the moment we see a non-empty username.
  // Once true, showUsernameModal will never be set back to true for this session.
  const usernameConfirmed = useRef(false);

  // usernameRef: mirrors profile.username so modal logic can read it without
  // depending on stale closure values across concurrent loadProfile calls.
  const usernameRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    const fetched = await fetchOrCreateProfile(userId);
    setProfile(fetched);

    // Fetch vault fragment count for unlock check
    fetch(`/api/progress?userId=${userId}`)
      .then((r) => r.json())
      .then((data) => {
        setVaultFragmentCount(data.fragments?.length ?? 0);
      })
      .catch(() => {});

    // was: setShowUsernameModal(true) inside evaluateUsernameModal — deleted entirely
    const { data: usernameRow } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .single();

    if (!usernameRow || !usernameRow.username || usernameRow.username.trim() === "") {
      setShowUsernameModal(true);
    } else {
      setShowUsernameModal(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("username, is_admin, subscription_status, purchased_npcs")
      .eq("id", user.id)
      .maybeSingle();
    if (data) {
      const updated: Profile = {
        username: data.username ?? null,
        is_admin: data.is_admin ?? false,
        subscription_status: data.subscription_status ?? "free",
        purchased_npcs: data.purchased_npcs ?? [],
      };
      setProfile(updated);
      // refreshProfile is used for subscription/purchase updates — do not re-evaluate modal.
    }
  }, [user]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        loadProfile(session.user.id).finally(() => setIsLoading(false));
      } else {
        setIsLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          loadProfile(session.user.id);
        }
      }
      if (event === "SIGNED_OUT") {
        setSession(null);
        setUser(null);
        setProfile(null);
        // Reset all session-scoped latch state so next login evaluates cleanly.
        usernameConfirmed.current = false;
        usernameRef.current = null;
        setShowUsernameModal(false);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const signOut = async () => {
    await supabase.auth.signOut();
    // Imperatively reset latch (SIGNED_OUT handler also fires, belt-and-suspenders).
    usernameConfirmed.current = false;
    usernameRef.current = null;
    setShowUsernameModal(false);
    setUser(null);
    setSession(null);
    setProfile(null);
    router.push("/");
  };

  // Called by UsernameModal after a successful save — immediately latches confirmed
  // and closes the modal without waiting for a Supabase round-trip.
  const updateProfileUsername = useCallback((username: string) => {
    usernameConfirmed.current = true;
    usernameRef.current = username;
    setProfile((prev) => (prev ? { ...prev, username } : prev));
    setShowUsernameModal(false);
  }, []);

  const isAdmin = profile?.is_admin ?? false;
  const isSubscribed = profile?.subscription_status === "active";
  const purchasedNpcs: string[] = profile?.purchased_npcs ?? [];

  const isNpcUnlocked = useCallback(
    (npcId: string): boolean => {
      // Admin bypasses everything including Vault
      if (isAdmin) return true;

      // Dr. Thorne always free
      if (FREE_NPCS.includes(npcId)) return true;

      // The Vault — NEVER unlocked by purchase or subscription, only by fragments
      if (npcId === "the-vault") {
        return vaultFragmentCount >= 10;
      }

      // All other NPCs — subscription or purchase
      if (isSubscribed) return true;
      if (purchasedNpcs.includes(npcId)) return true;

      return false;
    },
    [isAdmin, isSubscribed, purchasedNpcs, vaultFragmentCount]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isAdmin,
        isSubscribed,
        purchasedNpcs,
        vaultFragmentCount,
        isNpcUnlocked,
        signOut,
        refreshProfile,
        isLoading,
        isAuthModalOpen,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
        needsUsername: showUsernameModal,
        updateProfileUsername,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
