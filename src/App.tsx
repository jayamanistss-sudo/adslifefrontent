import React, { useEffect, Component, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";

class ErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean; message: string }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center bg-[var(--surface)]">
          <div className="text-5xl mb-4">⚠️</div>
          <h2 className="text-xl font-bold text-[var(--text)] mb-2">Something went wrong</h2>
          <p className="text-sm text-[var(--text-muted)] mb-6 max-w-sm">{this.state.message || "An unexpected error occurred."}</p>
          <button
            onClick={() => {
              this.setState({ hasError: false, message: "" });
              globalThis.location.href = "/feed";
            }}
            className="btn btn-primary"
          >
            Go back to Feed
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
import Layout from "./components/Layout";
import { lazyPage } from "./utils/lazyPage";
import PageLoading from "./components/PageLoading";
import { useUserStore } from "./store/useUserStore";
import { usePermissionStore } from "./store/usePermissionStore";
import { api, endpoints } from "./utils/api";
// Pages
const Login = lazyPage(() => import("./pages/Login"));
const Register = lazyPage(() => import("./pages/Register"));
const ForgotPassword = lazyPage(() => import("./pages/ForgotPassword"));
const ResetPassword = lazyPage(() => import("./pages/ResetPassword"));
const BecomeVendor = lazyPage(() => import("./pages/BecomeVendor"));
const Terms = lazyPage(() => import("./pages/Terms"));
const Privacy = lazyPage(() => import("./pages/Privacy"));
const DeleteAccount = lazyPage(() => import("./pages/DeleteAccount"));
import Feed from "./pages/Feed";
const GroupDeals = lazyPage(() => import("./pages/GroupDeals"));
const Leaderboard = lazyPage(() => import("./pages/Leaderboard"));
const Profile = lazyPage(() => import("./pages/Profile"));
const Settings = lazyPage(() => import("./pages/Settings"));
const OfferDetail = lazyPage(() => import("./pages/OfferDetail"));
const VendorProfile = lazyPage(() => import("./pages/VendorProfile"));
const OffersMap = lazyPage(() => import("./pages/OffersMap"));
const CashfreeTest = lazyPage(() => import("./pages/CashfreeTest"));

// Vendor pages
const VendorDashboard = lazyPage(() => import("./pages/vendor/VendorDashboard"));
const HeatmapAnalytics = lazyPage(() => import("./pages/vendor/HeatmapAnalytics"));
const AudienceInsights = lazyPage(() => import("./pages/vendor/AudienceInsights"));
const VendorReviews = lazyPage(() => import("./pages/vendor/VendorReviews"));
const VendorPayments = lazyPage(() => import("./pages/vendor/VendorPayments"));
const BenchmarkPage = lazyPage(() => import("./pages/vendor/BenchmarkPage"));
const ROICalculator = lazyPage(() => import("./pages/vendor/ROICalculator"));
const ABTestDashboard = lazyPage(() => import("./pages/vendor/ABTestDashboard"));
const NeighborhoodTargeting = lazyPage(() => import("./pages/vendor/NeighborhoodTargeting"));
const BudgetSuggester = lazyPage(() => import("./pages/vendor/BudgetSuggester"));

// New vendor pages
const ManageOffers = lazyPage(() => import("./pages/vendor/ManageOffers"));
const EditVendorProfile = lazyPage(() => import("./pages/vendor/EditVendorProfile"));
const CreateGroupDeal = lazyPage(() => import("./pages/vendor/CreateGroupDeal"));
const BannerAdRequest = lazyPage(() => import("./pages/vendor/BannerAdRequest"));
const SupportTickets = lazyPage(() => import("./pages/vendor/SupportTickets"));
const SelectPlan = lazyPage(() => import("./pages/vendor/SelectPlan"));
const RenewPlan = lazyPage(() => import("./pages/vendor/RenewPlan"));

// Admin pages
const FraudDashboard = lazyPage(() => import("./pages/admin/FraudDashboard"));
const AdminDashboard = lazyPage(() => import("./pages/admin/AdminDashboard"));
const AdminAnalytics = lazyPage(() => import("./pages/admin/AdminAnalytics"));
const VendorRequests = lazyPage(() => import("./pages/admin/VendorRequests"));
const AdminSupportTickets = lazyPage(() => import("./pages/admin/AdminSupportTickets"));
const AdminBannerAds = lazyPage(() => import("./pages/admin/AdminBannerAds"));
const AdminUsers = lazyPage(() => import("./pages/admin/AdminUsers"));
const AdminUserDetail = lazyPage(() => import("./pages/admin/AdminUserDetail"));
const AdminOffers = lazyPage(() => import("./pages/admin/AdminOffers"));
const AdminDiscovery = lazyPage(() => import("./pages/admin/AdminDiscovery"));
const AdminVendors = lazyPage(() => import("./pages/admin/AdminVendors"));
const AdminVendorDetail = lazyPage(() => import("./pages/admin/AdminVendorDetail"));
const AdminSpotlight = lazyPage(() => import("./pages/admin/AdminSpotlight"));
const AdminReviews = lazyPage(() => import("./pages/admin/AdminReviews"));
const AdminGroupDeals = lazyPage(() => import("./pages/admin/AdminGroupDeals"));
const AdminSecurityLogs = lazyPage(() => import("./pages/admin/AdminSecurityLogs"));
const AdminPayments = lazyPage(() => import("./pages/admin/AdminPayments"));
const AdminNotificationTemplates = lazyPage(() => import("./pages/admin/AdminNotificationTemplates"));
const AdminLeaderboard = lazyPage(() => import("./pages/admin/AdminLeaderboard"));
const AdminFeaturedOffers = lazyPage(() => import("./pages/admin/AdminFeaturedOffers"));
const AdminFeedTuning = lazyPage(() => import("./pages/admin/AdminFeedTuning"));
const AdminCategories = lazyPage(() => import("./pages/admin/AdminCategories"));
const AdminSubscriptions = lazyPage(() => import("./pages/admin/AdminSubscriptions"));
const AdminSiteSettings = lazyPage(() => import("./pages/admin/AdminSiteSettings"));
const AdminNotificationSettings = lazyPage(() => import("./pages/admin/AdminNotificationSettings"));
const EmployeeOnboarding = lazyPage(() => import("./pages/admin/EmployeeOnboarding"));
const RoleManagement = lazyPage(() => import("./pages/admin/RoleManagement"));
const DangerZone = lazyPage(() => import("./pages/admin/DangerZone"));
import AccessDenied from "./pages/AccessDenied";

function ProtectedRoute({
  children, roles, requiredPermission,
}: {
  readonly children: React.ReactNode;
  readonly roles?: string[];
  readonly requiredPermission?: { module: string; action: string };
}) {
  const { isAuthenticated, authChecked, user } = useUserStore();
  const { can, loaded: permissionsLoaded } = usePermissionStore();

  // The httpOnly cookie isn't JS-readable, so there's no way to know
  // synchronously on first render whether this is a logged-in user
  // refreshing the page or a genuinely logged-out visitor — authChecked
  // only flips true once App's boot-time /auth/me call resolves either way.
  // Redirecting before that would bounce every already-logged-in user to
  // /login on every page load.
  if (!authChecked) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && user && !roles.includes(user.role)) return <Navigate to="/feed" replace />;
  // Only role='admin' users go through the fine-grained permission check —
  // vendors/users never carry RBAC permissions at all.
  if (requiredPermission && user?.role === "admin") {
    if (!permissionsLoaded) return null;
    if (!can(requiredPermission.module, requiredPermission.action)) return <AccessDenied />;
  }
  return <>{children}</>;
}

export default function App() {
  const { setAuthChecked } = useUserStore();
  const { fetchPermissions, reset: resetPermissions } = usePermissionStore();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  // Boot-time session check — the only source of truth for "is this user
  // logged in" now that the JWT lives solely in the httpOnly cookie.
  // Previously gated behind a localStorage-derived isAuthenticated flag and
  // only refreshed already-known-logged-in users' data; now this call
  // itself is what determines isAuthenticated in the first place, for every
  // visitor including anonymous ones (skipAuthRedirect keeps their 401 from
  // bouncing them to /login).
  useEffect(() => {
    api.get(endpoints.authMe, { skipAuthRedirect: true }).then((res) => {
      if (res.data.success) {
        const u = res.data.data;
        setAuthChecked({
          id: u.id,
          name: u.name,
          email: u.email,
          streakDays: Number.parseInt(u.streak_count) || 0,
          role: u.role,
          adminRole: u.admin_role ?? null,
          city: u.city ?? undefined,
          phone: u.phone ?? undefined,
          lat: u.lat != null ? Number.parseFloat(u.lat) : undefined,
          lng: u.lng != null ? Number.parseFloat(u.lng) : undefined,
          avatarUrl: u.avatar_url ?? undefined,
          loginCount: u.login_count,
          emailAlerts: u.email_alerts,
          pushEnabled: u.push_enabled,
        });
        if (u.role === "admin") fetchPermissions();
      } else {
        setAuthChecked(null);
        resetPermissions();
      }
    }).catch(() => setAuthChecked(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Toaster
          position="top-center"
          containerStyle={{ zIndex: 999999 }}
          toastOptions={{
            duration: 3500,
            style: {
              background: 'var(--surface)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              boxShadow: 'var(--shadow-lg)',
              fontSize: '0.875rem',
              fontWeight: 500,
              padding: '12px 16px',
              maxWidth: '420px',
            },
            success: {
              iconTheme: { primary: 'var(--accent)', secondary: '#fff' },
            },
            error: {
              iconTheme: { primary: 'var(--danger)', secondary: '#fff' },
            },
          }}
        />
        <Suspense fallback={<PageLoading fullScreen />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/become-vendor" element={<BecomeVendor />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/delete-account" element={<DeleteAccount />} />

          {/* Public routes — no login needed */}
          <Route
            path="/"
            element={
              <Layout>
                <Feed />
              </Layout>
            }
          />
          <Route
            path="/feed"
            element={
              <Layout>
                <Feed />
              </Layout>
            }
          />

          {/* Public routes — no login needed */}
          <Route
            path="/offer/:id"
            element={
              <Layout>
                <OfferDetail />
              </Layout>
            }
          />
          <Route
            path="/leaderboard"
            element={
              <Layout>
                <Leaderboard />
              </Layout>
            }
          />
          <Route
            path="/group-deals"
            element={
              <Layout>
                <GroupDeals />
              </Layout>
            }
          />
          <Route
            path="/shop/:id"
            element={
              <Layout>
                <VendorProfile />
              </Layout>
            }
          />
          <Route
            path="/map"
            element={
              <Layout>
                <OffersMap />
              </Layout>
            }
          />
          <Route
            path="/pay-test"
            element={
              // Was reachable by any logged-in user — its own comment claims
              // "sandbox keys, no real money moves," but VITE_CASHFREE_ENV is
              // 'production' for both dev and prod builds, so it actually ran
              // live Cashfree charges. Admin-only until it's wired to force
              // sandbox mode regardless of the site-wide env setting.
              <ProtectedRoute roles={["admin"]}>
                <Layout>
                  <CashfreeTest />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Protected routes — login required */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Layout>
                  <Profile />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Layout>
                  <Settings />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/dashboard"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <VendorDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/heatmap"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <HeatmapAnalytics />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/audience"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <AudienceInsights />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/reviews"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <VendorReviews />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/payments"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <VendorPayments />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/benchmark"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <BenchmarkPage />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/roi/:offerId"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <ROICalculator />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/ab-test"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <ABTestDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/targeting"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <NeighborhoodTargeting />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/budget"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <BudgetSuggester />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/offers"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <ManageOffers />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/edit-profile"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <EditVendorProfile />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/create-group-deal"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <CreateGroupDeal />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/banner-ads"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <BannerAdRequest />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/support"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <SupportTickets />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/select-plan"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <SelectPlan />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vendor/renew-plan"
            element={
              <ProtectedRoute roles={["vendor", "admin"]}>
                <Layout>
                  <RenewPlan />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "dashboard", action: "view" }}>
                <Layout>
                  <AdminDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "analytics", action: "view" }}>
                <Layout>
                  <AdminAnalytics />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/vendor-requests"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "vendor_requests", action: "view" }}>
                <Layout>
                  <VendorRequests />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/support-tickets"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "support_tickets", action: "view" }}>
                <Layout>
                  <AdminSupportTickets />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/banner-ads"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "banner_ads", action: "view" }}>
                <Layout>
                  <AdminBannerAds />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/fraud"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "fraud", action: "view" }}>
                <Layout>
                  <FraudDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "users", action: "view" }}>
                <Layout>
                  <AdminUsers />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users/:id"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "users", action: "view" }}>
                <Layout>
                  <AdminUserDetail />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/discovery"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "offers", action: "view" }}>
                <Layout>
                  <AdminDiscovery />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/all-offers"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "offers", action: "view" }}>
                <Layout>
                  <AdminOffers />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/vendors"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "vendors", action: "view" }}>
                <Layout>
                  <AdminVendors />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/vendors/:id"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "vendors", action: "view" }}>
                <Layout>
                  <AdminVendorDetail />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/spotlight"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "spotlight", action: "view" }}>
                <Layout>
                  <AdminSpotlight />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reviews"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "reviews", action: "view" }}>
                <Layout>
                  <AdminReviews />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/group-deals"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "group_deals", action: "view" }}>
                <Layout>
                  <AdminGroupDeals />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/security-logs"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "security_logs", action: "view" }}>
                <Layout>
                  <AdminSecurityLogs />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/payments"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "payments", action: "view" }}>
                <Layout>
                  <AdminPayments />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/notification-templates"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "notification_templates", action: "view" }}>
                <Layout>
                  <AdminNotificationTemplates />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/leaderboard"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "leaderboard", action: "view" }}>
                <Layout>
                  <AdminLeaderboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/featured-offers"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "featured_offers", action: "view" }}>
                <Layout>
                  <AdminFeaturedOffers />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/feed-tuning"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "feed_tuning", action: "view" }}>
                <Layout>
                  <AdminFeedTuning />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/categories"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "categories", action: "view" }}>
                <Layout>
                  <AdminCategories />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/subscriptions"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "subscriptions", action: "view" }}>
                <Layout>
                  <AdminSubscriptions />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/site-settings"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "site_settings", action: "view" }}>
                <Layout>
                  <AdminSiteSettings />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/notification-settings"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "notification_settings", action: "view" }}>
                <Layout>
                  <AdminNotificationSettings />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/employees"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "employees", action: "view" }}>
                <Layout>
                  <EmployeeOnboarding />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/roles"
            element={
              <ProtectedRoute roles={["admin"]} requiredPermission={{ module: "roles_permissions", action: "view" }}>
                <Layout>
                  <RoleManagement />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/danger-zone"
            element={
              <ProtectedRoute roles={["admin"]}>
                <Layout>
                  <DangerZone />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/feed" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
