import {
  LayoutDashboard,
  Users,
  CreditCard,
  Receipt,
  BookOpen,
  FolderKanban,
  Calendar,
  FileText,
  Newspaper,
  Inbox,
  UserCheck,
  Settings
} from 'lucide-react';

/**
 * Grouped Admin Sidebar Navigation per DESIGN.md & UI Direction
 * Single Source of Truth for Navigation Items & Permissions.
 */
export const SIDEBAR_GROUPS = [
  {
    heading: 'Overview',
    items: [
      {
        label: 'Dashboard',
        path: '/admin/dashboard',
        icon: LayoutDashboard,
        permission: 'dashboard:read'
      }
    ]
  },
  {
    heading: 'People and dues',
    items: [
      {
        label: 'Members',
        path: '/admin/members',
        icon: Users,
        permission: 'members:read'
      },
      {
        label: 'Subscriptions',
        path: '/admin/subscriptions',
        icon: CreditCard,
        permission: 'subscriptions:read'
      },
      {
        label: 'Payments',
        path: '/admin/payments',
        icon: Receipt,
        permission: 'payments:read'
      }
    ]
  },
  {
    heading: 'Club',
    items: [
      {
        label: 'Accounts',
        path: '/admin/accounts',
        icon: BookOpen,
        permission: ['accounts:read', 'project_expense_create']
      },
      {
        label: 'Projects',
        path: '/admin/projects',
        icon: FolderKanban,
        permission: 'projects:read'
      },
      {
        label: 'Meetings',
        path: '/admin/meetings',
        icon: Calendar,
        permission: 'meetings:read'
      }
    ]
  },
  {
    heading: 'Website',
    items: [
      {
        label: 'Pages',
        path: '/admin/pages',
        icon: FileText,
        permission: 'pages:read'
      },
      {
        label: 'News',
        path: '/admin/news',
        icon: Newspaper,
        permission: 'news:read'
      },
      {
        label: 'Enquiries',
        path: '/admin/enquiries',
        icon: Inbox,
        permission: 'enquiries:read'
      }
    ]
  },
  {
    heading: 'Admin',
    items: [
      {
        label: 'Users',
        path: '/admin/users',
        icon: UserCheck,
        permission: 'users:read'
      },
      {
        label: 'Settings',
        path: '/admin/settings',
        icon: Settings,
        permission: 'settings:read'
      }
    ]
  }
];

export const SIDEBAR_NAV_ITEMS = SIDEBAR_GROUPS.flatMap((g) => g.items);
