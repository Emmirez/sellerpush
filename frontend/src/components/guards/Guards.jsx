import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageLoader } from '../ui/States.jsx';

/** UI-only guards. The API enforces every role and permission server-side. */
export function RequireAuth() {
  const { status, user } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <PageLoader />;
  if (status !== 'authed') return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (['super_admin', 'admin'].includes(user.role) && loc.pathname.startsWith('/dashboard')) return <Navigate to="/admin" replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { status, isAdmin } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <PageLoader />;
  if (status !== 'authed') return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export function RequireGuest() {
  const { status, isAdmin } = useAuth();
  if (status === 'loading') return <PageLoader />;
  if (status === 'authed') return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
  return <Outlet />;
}
