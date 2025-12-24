import { useState } from "react";
import "./login.css";
import { signIn, signUp, supabase } from "../lib/supabaseHelpers";

export default function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(email, password);
      // attempt to read the signed-in user immediately and pass to parent
      try {
        const [{ data: sessionData }, { data: userData }] = await Promise.all([
          supabase.auth.getSession(),
          supabase.auth.getUser()
        ]);
        console.log('signIn session:', sessionData);
        console.log('signIn user:', userData?.user);

        // pass the user object to parent (optional: some callers may ignore it)
        onLogin(userData?.user || null);

        // If we didn't get a session/user, try a reload as a fallback to let the app rehydrate auth
        if (!sessionData?.session || !userData?.user) {
          console.warn('No session or user after signIn; reloading to rehydrate auth state');
          // give the client a moment to persist and then reload
          setTimeout(() => window.location.reload(), 300);
        }
      } catch (e) {
        console.warn('getUser after signIn failed', e);
        onLogin();
      }
    } catch (err) {
      console.error("Login error:", err);
      alert("Login failed: " + (err.message || err.error?.message || err));
    } finally {
      setLoading(false);
    }
  };

  const createTestAdmin = async () => {
    const emailInput = prompt("Admin email", "admin@kavari.com");
    const passwordInput = prompt("Admin password", "kavari123");
    if (!emailInput || !passwordInput) return;
    setLoading(true);
    try {
      await signUp(emailInput, passwordInput);
      alert('Admin created and signed in as ' + emailInput);
      onLogin();
    } catch (err) {
      console.error("Create admin error:", err);
      alert('Failed to create admin: ' + (err.message || err.error?.message || err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h1 className="brand">KAVARI STORE</h1>
        <p className="subtitle">Inventory & Sales Management</p>

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@youremail.com"
              required
            />
          </div>

          <div className="input-group">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>

          <button type="submit" className="login-btn" disabled={loading}>{loading ? 'Signing in...' : 'Login'}</button>

          {import.meta.env.DEV ? (
            <div style={{ marginTop: 12 }}>
              <button type="button" className="login-btn" onClick={createTestAdmin} disabled={loading}>Create test admin (dev only)</button>
            </div>
          ) : null}
        </form>
      </div>
    </div>
  );
}
