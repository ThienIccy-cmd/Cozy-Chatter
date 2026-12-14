import { useCallback, useState } from "react";
import { currentUser } from "../data/mock";

const KEY = "cozy-session";

// The mock data shares one `currentUser` object, so updating it in place
// makes the new name show up everywhere. Replace with real profile data later.
function applyProfile(user) {
  currentUser.name = user.name;
  currentUser.initial = user.name.trim()[0]?.toUpperCase() ?? "?";
}

function load() {
  try {
    const user = JSON.parse(localStorage.getItem(KEY));
    if (user?.name && user?.email) {
      applyProfile(user);
      return user;
    }
  } catch {
    /* storage unavailable or corrupted */
  }
  return null;
}

// Frontend-only session: there is no server to check credentials against yet.
export function useAuth() {
  const [user, setUser] = useState(load);

  const signIn = useCallback((profile) => {
    applyProfile(profile);
    setUser(profile);
    try {
      localStorage.setItem(KEY, JSON.stringify(profile));
    } catch {
      /* ignore */
    }
  }, []);

  const signOut = useCallback(() => {
    setUser(null);
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }, []);

  return { user, signIn, signOut };
}
