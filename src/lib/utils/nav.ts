export interface NavItem {
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: "LayoutDashboard", exact: true },
  { href: "/leads", label: "Leads", icon: "Users" },
  { href: "/growth", label: "Growth", icon: "TrendingUp" },
  { href: "/content", label: "Content", icon: "PenLine" },
  { href: "/calendar", label: "Calendar", icon: "CalendarDays" },
  { href: "/inbox", label: "Inbox", icon: "Inbox" },
  { href: "/analytics", label: "Analytics", icon: "BarChart3" },
  { href: "/activity", label: "Activity", icon: "History" },
  { href: "/settings", label: "Settings", icon: "Settings" },
];

export const SECONDARY_NAV: NavItem[] = [
  { href: "/connections", label: "Connections", icon: "Plug" },
  { href: "/model-card", label: "Model card", icon: "FileText" },
];
