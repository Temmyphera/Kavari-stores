import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useState, useEffect } from "react";
import { signOut, supabase } from "./lib/supabaseHelpers";

import Login from "./components/Login.jsx";
import Dashboard from "./components/Dashboard.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import Store from "./components/Store.jsx";

export default function App() {
  const [adminLoggedIn, setAdminLoggedIn] = useState(() => !!sessionStorage.getItem("admin_logged_in"));
  // optional stored admin user object for immediate display
  const [adminUser, setAdminUser] = useState(null);

  // initialize from supabase session and subscribe to auth state
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (supabase?.auth?.getSession) {
          const { data } = await supabase.auth.getSession();
          console.debug('initial supabase.getSession ->', data);
          if (!mounted) return;
          setAdminLoggedIn(!!data?.session);
          if (data?.session) sessionStorage.setItem("admin_logged_in", "1");

          // quick diagnostic: detect whether the Supabase token is persisted locally
          try {
            const tokenKey = localStorage.getItem('@supabase.auth.token') ? '@supabase.auth.token' : null;
            console.debug('local session token present:', !!tokenKey);
          } catch (e) { /* ignore if localStorage inaccessible */ }
        }
        if (supabase?.auth?.onAuthStateChange) {
          const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
            console.debug('onAuthStateChange', _event, session);
            setAdminLoggedIn(!!session);
            if (!session) sessionStorage.removeItem("admin_logged_in");
            else sessionStorage.setItem("admin_logged_in", "1");
          });
          return () => sub?.subscription?.unsubscribe?.();
        }
      } catch (e) { console.warn("Supabase init error", e); }
    })();

    return () => { mounted = false; };
  }, []);

  const handleAdminLogin = (user) => {
    setAdminLoggedIn(true);
    sessionStorage.setItem("admin_logged_in", "1");
    if (user) setAdminUser(user);
    else {
      // try to hydrate from supabase session
      (async () => {
        try {
          const { data } = await supabase.auth.getUser();
          setAdminUser(data?.user || null);
        } catch (e) { console.warn('hydrate user failed', e); }
      })();
    }
  };

  const handleAdminLogout = async () => {
    try { await signOut(); } catch (e) { /* ignore if supabase not configured */ }
    sessionStorage.removeItem("admin_logged_in");
    setAdminLoggedIn(false);
    setAdminUser(null);
    // use direct redirect instead of useNavigate (avoids hook usage outside Router)
    window.location.href = "/admin";
  };

  return (
    <BrowserRouter>
      <Routes>

        {/* PUBLIC CUSTOMER STORE */}
        <Route path="/" element={<Store />} />

        {/* ADMIN LOGIN */}
        <Route
          path="/admin"
          element={
              adminLoggedIn ? (
              <ErrorBoundary>
                <Dashboard onLogout={handleAdminLogout} adminUser={adminUser} />
              </ErrorBoundary>
            ) : (
              <Login onLogin={handleAdminLogin} />
            )
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
