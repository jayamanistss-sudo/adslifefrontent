import {
  LayoutDashboard, Activity, Users, Building2, UserPlus, Tag, Star, Sparkles, Image,
  Users2, LayoutGrid, CreditCard, Receipt, Trophy, Sliders, Bell, BellRing, MessageSquare,
  Zap, LifeBuoy, ShieldAlert, SlidersHorizontal, UserCog, KeyRound, AlertTriangle,
  BarChart2, Flame, Globe, TrendingUp, FlaskConical, Crosshair, Wallet, Store, Layers, Calculator, RefreshCw,
  Compass, Map as MapIcon, User, Settings,
} from 'lucide-react';

/**
 * Google-console style navigation for every page rendered inside Layout:
 * the customer app ("app": feed, map, group deals, …), the Business console
 * (/vendor/*) and the Admin console (/admin/*).
 */

export type ConsoleKind = 'app' | 'admin' | 'vendor';

export interface ConsoleNavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  /** RBAC module key (admin only) — item is hidden when the employee can't view it. */
  moduleKey?: string;
  /** Shown only to Super Admins (no RBAC grant path). */
  superOnly?: boolean;
  /** Not listed in the nav, only used for breadcrumbs/search of sub-pages. */
  hidden?: boolean;
  /** Only shown to signed-in users. */
  auth?: boolean;
  /** Extra path prefixes that should highlight this item (e.g. /offer/12 → Discover). */
  alsoMatch?: string[];
}

export interface ConsoleNavGroup {
  title?: string;
  items: ConsoleNavItem[];
}

export const CONSOLE_TITLES: Record<ConsoleKind, string> = {
  app: 'AdsLife',
  admin: 'Admin console',
  vendor: 'Business console',
};

export const APP_NAV: ConsoleNavGroup[] = [
  {
    items: [
      { to: '/feed', label: 'Discover', icon: Compass, alsoMatch: ['/offer', '/shop'] },
      { to: '/map', label: 'Offers map', icon: MapIcon },
      { to: '/group-deals', label: 'Group Deals', icon: Users2 },
      { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    ],
  },
  {
    title: 'You',
    items: [
      { to: '/profile', label: 'Profile', icon: User, auth: true },
      { to: '/settings', label: 'Settings', icon: Settings, auth: true },
    ],
  },
];

export const ADMIN_NAV: ConsoleNavGroup[] = [
  {
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, moduleKey: 'dashboard' },
      { to: '/admin/analytics', label: 'Analytics', icon: Activity, moduleKey: 'analytics' },
    ],
  },
  {
    title: 'People',
    items: [
      { to: '/admin/users', label: 'Users', icon: Users, moduleKey: 'users' },
      { to: '/admin/vendors', label: 'Vendors', icon: Building2, moduleKey: 'vendors' },
      { to: '/admin/vendor-requests', label: 'Vendor requests', icon: UserPlus, moduleKey: 'vendor_requests' },
    ],
  },
  {
    title: 'Content',
    items: [
      { to: '/admin/all-offers', label: 'All offers', icon: Tag, moduleKey: 'offers' },
      { to: '/admin/discovery', label: 'Offer discovery', icon: Globe, moduleKey: 'offers' },
      { to: '/admin/featured-offers', label: 'Featured offers', icon: Star, moduleKey: 'featured_offers' },
      { to: '/admin/spotlight', label: 'Spotlight', icon: Sparkles, moduleKey: 'spotlight' },
      { to: '/admin/banner-ads', label: 'Banner ads', icon: Image, moduleKey: 'banner_ads' },
      { to: '/admin/group-deals', label: 'Group deals', icon: Users2, moduleKey: 'group_deals' },
      { to: '/admin/categories', label: 'Categories', icon: LayoutGrid, moduleKey: 'categories' },
    ],
  },
  {
    title: 'Revenue',
    items: [
      { to: '/admin/payments', label: 'Payments', icon: Receipt, moduleKey: 'payments' },
      { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard, moduleKey: 'subscriptions' },
    ],
  },
  {
    title: 'Engagement',
    items: [
      { to: '/admin/leaderboard', label: 'Leaderboard', icon: Trophy, moduleKey: 'leaderboard' },
      { to: '/admin/feed-tuning', label: 'Feed tuning', icon: Sliders, moduleKey: 'feed_tuning' },
      { to: '/admin/notification-settings', label: 'Notifications', icon: Bell, moduleKey: 'notification_settings' },
      { to: '/admin/notification-templates', label: 'Notification templates', icon: BellRing, moduleKey: 'notification_templates' },
    ],
  },
  {
    title: 'Trust & safety',
    items: [
      { to: '/admin/reviews', label: 'Reviews', icon: MessageSquare, moduleKey: 'reviews' },
      { to: '/admin/fraud', label: 'Fraud center', icon: Zap, moduleKey: 'fraud' },
      { to: '/admin/support-tickets', label: 'Support tickets', icon: LifeBuoy, moduleKey: 'support_tickets' },
      { to: '/admin/security-logs', label: 'Security & logs', icon: ShieldAlert, moduleKey: 'security_logs' },
    ],
  },
  {
    title: 'Settings',
    items: [
      { to: '/admin/site-settings', label: 'Site settings', icon: SlidersHorizontal, moduleKey: 'site_settings' },
      { to: '/admin/employees', label: 'Employees', icon: UserCog, moduleKey: 'employees' },
      { to: '/admin/roles', label: 'Roles & permissions', icon: KeyRound, moduleKey: 'roles_permissions' },
      { to: '/admin/danger-zone', label: 'Danger zone', icon: AlertTriangle, superOnly: true },
    ],
  },
];

export const VENDOR_NAV: ConsoleNavGroup[] = [
  {
    items: [
      { to: '/vendor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Promote',
    items: [
      { to: '/vendor/offers', label: 'My offers', icon: Tag },
      { to: '/vendor/create-group-deal', label: 'Group deals', icon: Users2 },
      { to: '/vendor/banner-ads', label: 'Banner ads', icon: Image },
    ],
  },
  {
    title: 'Insights',
    items: [
      { to: '/vendor/audience', label: 'Audience', icon: BarChart2 },
      { to: '/vendor/heatmap', label: 'Customer heatmap', icon: Flame },
      { to: '/vendor/benchmark', label: 'Benchmark', icon: TrendingUp },
      { to: '/vendor/ab-test', label: 'A/B tests', icon: FlaskConical },
      { to: '/vendor/targeting', label: 'Targeting', icon: Crosshair },
      { to: '/vendor/budget', label: 'Budget planner', icon: Wallet },
      { to: '/vendor/roi', label: 'ROI calculator', icon: Calculator, hidden: true },
    ],
  },
  {
    title: 'Customers',
    items: [
      { to: '/vendor/reviews', label: 'Reviews', icon: MessageSquare },
      { to: '/vendor/support', label: 'Support', icon: LifeBuoy },
    ],
  },
  {
    title: 'Account',
    items: [
      { to: '/vendor/edit-profile', label: 'Shop profile', icon: Store },
      { to: '/vendor/payments', label: 'Billing & payments', icon: CreditCard },
      { to: '/vendor/select-plan', label: 'Plans', icon: Layers },
      { to: '/vendor/renew-plan', label: 'Renew plan', icon: RefreshCw, hidden: true },
    ],
  },
];

/** Which area a pathname belongs to — everything outside the two consoles is the customer app. */
export function consoleKindFor(pathname: string): ConsoleKind {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return 'admin';
  if (pathname === '/vendor' || pathname.startsWith('/vendor/')) return 'vendor';
  return 'app';
}

export function matchesPath(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(to + '/');
}

/** The nav item a pathname falls under (longest matching prefix wins). */
export function findNavItem(groups: ConsoleNavGroup[], pathname: string) {
  let best: { item: ConsoleNavItem; group: ConsoleNavGroup } | null = null;
  for (const group of groups) {
    for (const item of group.items) {
      const hit = matchesPath(pathname, item.to)
        || (item.alsoMatch ?? []).some((p) => matchesPath(pathname, p))
        || (item.to === '/feed' && pathname === '/');
      if (hit && (!best || item.to.length > best.item.to.length)) {
        best = { item, group };
      }
    }
  }
  return best;
}
