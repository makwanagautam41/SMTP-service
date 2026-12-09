import React, { createContext, useContext } from "react";
import { useAuthStore, selectAuthInitialized, selectUser } from "@/stores/useAuthStore";
import {
  useLoginMutation,
  useLogoutMutation,
  useRegisterMutation,
} from "@/hooks/useAuthQueries";
import { authEndpoints } from "@/lib/endpoints";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const user = useAuthStore(selectUser);
  const initialized = useAuthStore(selectAuthInitialized);
  const loginMutation = useLoginMutation();
  const registerMutation = useRegisterMutation();
  const logoutMutation = useLogoutMutation();

  const handleLogin = async (email, password) => {
    try {
      await loginMutation.mutateAsync({ email, password });
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  const handleRegister = async (name, email, password) => {
    try {
      const data = await registerMutation.mutateAsync({ name, email, password });
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
  };

  const verifyAccount = async (token) => {
    try {
      const data = await authEndpoints.verifyAccount(token);
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.message };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading: !initialized,
        handleLogin,
        handleRegister,
        handleLogout,
        verifyAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
