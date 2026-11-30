import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import LoadingScreen from '../common/LoadingScreen.jsx';
import ErrorState from '../common/ErrorState.jsx';

export const RequireAuth = ({ children }) => {
  const { isAuthenticated, isLoading, mustChangePassword, sessionError, retrySession } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingScreen message="Restoring administrative session..." />;
  }

  if (sessionError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <ErrorState
          title="Session Load Error"
          message={sessionError}
          onRetry={retrySession}
        />
      </div>
    );
  }

  if (!isAuthenticated) {
    // Preserve the intended location to return to after login
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  // Mandatory password change guard: lock out all screens except change-password
  if (mustChangePassword && location.pathname !== '/admin/change-password') {
    return <Navigate to="/admin/change-password" replace />;
  }

  return children ? children : <Outlet />;
};

export default RequireAuth;
