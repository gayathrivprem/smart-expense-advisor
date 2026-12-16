import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { LoadingState } from "./StateViews";

export default function ProtectedRoute({ children, allowedRole = "user" }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen relative z-10 flex items-center justify-center p-6 bg-transparent">
        <div className="w-full max-w-sm">
          <LoadingState message="Checking session..." />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={allowedRole === "admin" ? "/admin/login" : "/login"} replace />;
  }

  if (user.role !== allowedRole) {
    return <Navigate to={user.role === "admin" ? "/admin/dashboard" : "/dashboard"} replace />;
  }

  return children;
}
