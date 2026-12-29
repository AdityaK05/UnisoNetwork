import React from "react";
import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "./hooks/AuthContext";
import LandingPage from "@/pages/landing";

const NotFound = React.lazy(() => import("@/pages/not-found"));
const InternshipsPage = React.lazy(() => import("@/pages/internships"));
const GroupsPage = React.lazy(() => import("@/pages/groups"));
const EventsPage = React.lazy(() => import("@/pages/events"));
const ForumsPage = React.lazy(() => import("@/pages/forums"));
const ResourcesPage = React.lazy(() => import("@/pages/resources"));
const Login = React.lazy(() => import("@/pages/login"));
const Recovery = React.lazy(() => import("@/pages/recovery"));
const Signup = React.lazy(() => import("@/pages/signup"));
const Profile = React.lazy(() => import("@/pages/profile"));
const CreateGroupPage = React.lazy(() => import("@/pages/create-group"));
const MyGroupsPage = React.lazy(() => import("@/pages/my-groups"));

function PageLoading() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center gap-3 bg-background text-foreground">
      <span aria-hidden="true" className="h-6 w-6 rounded-full border-2 border-primary border-t-transparent motion-safe:animate-spin" />
      Loading UNiSO...
    </div>
  );
}

class RouteErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
        <h1 role="alert" className="text-xl font-semibold">UNiSO could not load this page.</h1>
        <button
          type="button"
          className="rounded-md bg-primary px-4 py-2 text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => window.location.reload()}
        >
          Refresh page
        </button>
      </main>
    );
  }
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoading />;
  return user ? children : <Login />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/login" component={Login} />
      <Route path="/forgot-password"><Recovery /></Route>
      <Route path="/reset-password/:token">{({ token }) => <Recovery token={token} />}</Route>
      <Route path="/reset-password"><Recovery token="" /></Route>
      <Route path="/signup" component={Signup} />
      <Route path="/internships"><ProtectedRoute><InternshipsPage /></ProtectedRoute></Route>
      <Route path="/groups"><ProtectedRoute><GroupsPage /></ProtectedRoute></Route>
      <Route path="/create-group"><ProtectedRoute><CreateGroupPage /></ProtectedRoute></Route>
      <Route path="/my-groups"><ProtectedRoute><MyGroupsPage /></ProtectedRoute></Route>
      <Route path="/events"><ProtectedRoute><EventsPage /></ProtectedRoute></Route>
      <Route path="/forums"><ProtectedRoute><ForumsPage /></ProtectedRoute></Route>
      <Route path="/resources"><ProtectedRoute><ResourcesPage /></ProtectedRoute></Route>
      <Route path="/profile"><ProtectedRoute><Profile /></ProtectedRoute></Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <RouteErrorBoundary>
            <React.Suspense fallback={<PageLoading />}>
              <Router />
            </React.Suspense>
          </RouteErrorBoundary>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
