import React, { createContext, useContext, useState, ReactNode } from 'react';
import { login as apiLogin } from '../api';

interface AuthCtx {
  token: string | null;
  username: string | null;
  isAdmin: boolean;
  loginFn: (user: string, pass: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('flamingo_token'));
  const [username, setUsername] = useState<string | null>(() => localStorage.getItem('flamingo_user'));

  const loginFn = async (user: string, pass: string) => {
    const data = await apiLogin(user, pass);
    localStorage.setItem('flamingo_token', data.token);
    localStorage.setItem('flamingo_user', data.username);
    setToken(data.token);
    setUsername(data.username);
  };

  const logout = () => {
    localStorage.removeItem('flamingo_token');
    localStorage.removeItem('flamingo_user');
    setToken(null);
    setUsername(null);
  };

  return (
    <AuthContext.Provider value={{ token, username, isAdmin: !!token, loginFn, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
};
