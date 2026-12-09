import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore, selectAuthInitialized, selectUser } from "@/stores/useAuthStore";
import { PageLoadingSkeleton } from "@/components/shared/StateViews";

const ProtectedRoute = () => {
  const user = useAuthStore(selectUser);
  const initialized = useAuthStore(selectAuthInitialized);
  const location = useLocation();

  if (!initialized) {
    return <PageLoadingSkeleton />;
  }

  if (!user) {
    const target = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(target)}`}
        replace
      />
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
