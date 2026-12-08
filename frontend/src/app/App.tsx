import { Navigate, Route, Routes, useParams } from 'react-router-dom'

import Layout from '@/components/Layout'
import * as Pages from '@/containers'

function LegacyTextEditorRedirect() {
  const { id } = useParams()
  return <Navigate to={id ? `/text-editor/${id}` : '/text-editor'} replace />
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/projects" replace />} />
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/projects" replace />} />
        <Route path="projects" element={<Pages.ProjectsPage />} />
        <Route path="overview" element={<Pages.OverviewPage />} />
        <Route path="links" element={<Pages.LinksPage />} />
        <Route path="tools/link-discover" element={<Pages.DiscoverPage />} />
        <Route path="tools/index-check" element={<Pages.IndexCheckPage />} />
        <Route path="text-editor" element={<Pages.TextStudioPage />} />
        <Route path="text-editor/:id" element={<Pages.TextStudioEditorPage />} />
        <Route path="tools/text-studio" element={<Navigate to="/text-editor" replace />} />
        <Route path="tools/text-studio/:id" element={<LegacyTextEditorRedirect />} />
        <Route path="text-studio" element={<Navigate to="/text-editor" replace />} />
        <Route path="text-studio/:id" element={<LegacyTextEditorRedirect />} />
        <Route path="discover" element={<Navigate to="/tools/link-discover" replace />} />
        <Route path="gsc" element={<Pages.GscPage />} />
        <Route path="analytics" element={<Pages.AnalyticsPage />} />
        <Route path="documents" element={<Pages.DocumentsPage />} />
        <Route path="site-pages" element={<Pages.SitePagesPage />} />
        <Route path="site-pages/:id" element={<Pages.SitePageDetailPage />} />
        <Route path="keywords" element={<Pages.KeywordsPage />} />
        <Route path="notifications" element={<Pages.NotificationsPage />} />

        <Route path="settings/categories" element={<Pages.CategoriesPage />} />
        <Route path="settings/page-groups" element={<Pages.PageGroupsPage />} />
        <Route path="settings/keyword-segments" element={<Pages.KeywordSegmentsPage />} />
        <Route path="settings/users" element={<Pages.UsersPage />} />
        <Route path="settings/user-roles" element={<Pages.UserRolesPage />} />
        <Route path="settings/languages" element={<Pages.LanguagesPage />} />
        <Route path="settings/audit-logs" element={<Pages.AuditLogsPage />} />
        <Route path="settings/integrations" element={<Pages.IntegrationsPage />} />
        <Route path="settings/notifications" element={<Pages.NotificationSettingsPage />} />
        <Route path="settings" element={<Navigate to="/settings/categories" replace />} />

        <Route path="categories" element={<Navigate to="/settings/categories" replace />} />
        <Route path="users" element={<Navigate to="/settings/users" replace />} />
        <Route path="user-roles" element={<Navigate to="/settings/user-roles" replace />} />
        <Route path="languages" element={<Navigate to="/settings/languages" replace />} />
        <Route path="audit-logs" element={<Navigate to="/settings/audit-logs" replace />} />
        <Route path="integrations" element={<Navigate to="/settings/integrations" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/projects" replace />} />
    </Routes>
  )
}
