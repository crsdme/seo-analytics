export type NavMenuItem = {
  id: string
  titleKey: string
  url?: string
  /** Open in a new tab (Google Sheet / Drive), not an in-app route. */
  external?: boolean
  icon: 'FolderKanban' | 'Link2' | 'Wrench' | 'ChartNoAxesCombined' | 'ChartColumn' | 'Settings' | 'Tags' | 'Users' | 'Shield' | 'Languages' | 'ScrollText' | 'Plug' | 'FileText' | 'FilePenLine' | 'KeyRound' | 'FolderOpen' | 'Sheet' | 'Target'
  items?: Array<{ id: string; titleKey: string; url: string; external?: boolean }>
}

export type NavSection = {
  id: string
  titleKey: string
  items: NavMenuItem[]
}

/** Main sidebar groups (content → stats). Project index is appended under stats. */
export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'content',
    titleKey: 'nav.sectionContent',
    items: [
      {
        id: 'projects',
        titleKey: 'nav.projects',
        url: '/projects',
        icon: 'FolderKanban',
      },
      {
        id: 'site-pages',
        titleKey: 'nav.sitePages',
        url: '/site-pages',
        icon: 'FileText',
      },
      {
        id: 'text-editor',
        titleKey: 'nav.textStudio',
        url: '/text-editor',
        icon: 'FilePenLine',
      },
      {
        id: 'keywords',
        titleKey: 'nav.keywords',
        url: '/keywords',
        icon: 'KeyRound',
      },
      {
        id: 'documents',
        titleKey: 'nav.documents',
        url: '/documents',
        icon: 'FolderOpen',
      },
      {
        id: 'links',
        titleKey: 'nav.links',
        url: '/links',
        icon: 'Link2',
      },
    ],
  },
  {
    id: 'stats',
    titleKey: 'nav.sectionStats',
    items: [
      {
        id: 'overview',
        titleKey: 'nav.overview',
        url: '/overview',
        icon: 'Target',
      },
      {
        id: 'gsc',
        titleKey: 'nav.gsc',
        url: '/gsc',
        icon: 'ChartNoAxesCombined',
      },
      {
        id: 'analytics',
        titleKey: 'nav.analytics',
        url: '/analytics',
        icon: 'ChartColumn',
      },
    ],
  },
]

/** @deprecated Use NAV_SECTIONS — kept for any leftover imports. */
export const NAV_MENU_ITEMS: NavMenuItem[] = NAV_SECTIONS.flatMap(s => s.items)

/** Pinned to sidebar footer, above Settings and the user block. */
export const NAV_TOOLS_ITEM: NavMenuItem = {
  id: 'tools',
  titleKey: 'nav.tools',
  icon: 'Wrench',
  items: [
    {
      id: 'link-discover',
      titleKey: 'nav.discover',
      url: '/tools/link-discover',
    },
    {
      id: 'index-check',
      titleKey: 'nav.indexCheck',
      url: '/tools/index-check',
    },
  ],
}

/** Pinned to sidebar footer, above the user block. */
export const NAV_SETTINGS_ITEM: NavMenuItem = {
  id: 'settings',
  titleKey: 'nav.settings',
  icon: 'Settings',
  items: [
    {
      id: 'categories',
      titleKey: 'nav.categories',
      url: '/settings/categories',
    },
    {
      id: 'pageGroups',
      titleKey: 'nav.pageGroups',
      url: '/settings/page-groups',
    },
    {
      id: 'keywordSegments',
      titleKey: 'nav.keywordSegments',
      url: '/settings/keyword-segments',
    },
    {
      id: 'users',
      titleKey: 'nav.users',
      url: '/settings/users',
    },
    {
      id: 'userRoles',
      titleKey: 'nav.userRoles',
      url: '/settings/user-roles',
    },
    {
      id: 'languages',
      titleKey: 'nav.languages',
      url: '/settings/languages',
    },
    {
      id: 'auditLogs',
      titleKey: 'nav.auditLogs',
      url: '/settings/audit-logs',
    },
    {
      id: 'integrations',
      titleKey: 'nav.integrations',
      url: '/settings/integrations',
    },
    {
      id: 'notifications',
      titleKey: 'nav.notificationSettings',
      url: '/settings/notifications',
    },
  ],
}

export const NAV_FOOTER_ITEMS: NavMenuItem[] = [NAV_TOOLS_ITEM, NAV_SETTINGS_ITEM]
