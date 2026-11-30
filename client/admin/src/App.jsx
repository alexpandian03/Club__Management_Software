import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import RequireAuth from './components/guards/RequireAuth.jsx';
import RequirePermission from './components/guards/RequirePermission.jsx';
import AdminLayout from './components/layout/AdminLayout.jsx';

import LoginPage from './pages/LoginPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import UnsubscribePage from './pages/UnsubscribePage.jsx';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import MembersListPage from './pages/members/MembersListPage.jsx';
import SubscriptionsListPage from './pages/subscriptions/SubscriptionsListPage.jsx';
import PlansPage from './pages/subscriptions/PlansPage.jsx';
import PaymentsListPage from './pages/payments/PaymentsListPage.jsx';
import ProjectsListPage from './pages/projects/ProjectsListPage.jsx';
import ProjectDetailPage from './pages/projects/ProjectDetailPage.jsx';
import MeetingsListPage from './pages/meetings/MeetingsListPage.jsx';
import MeetingDetailPage from './pages/meetings/MeetingDetailPage.jsx';
import LedgerListPage from './pages/accounts/LedgerListPage.jsx';
import AccountsSummaryPage from './pages/accounts/AccountsSummaryPage.jsx';
import PagesListPage from './pages/pages/PagesListPage.jsx';
import NewsListPage from './pages/news/NewsListPage.jsx';
import EnquiriesInboxPage from './pages/enquiries/EnquiriesInboxPage.jsx';
import UsersListPage from './pages/users/UsersListPage.jsx';
import SettingsPage from './pages/settings/SettingsPage.jsx';
import ForbiddenPage from './pages/ForbiddenPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export const App = () => {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/admin/login" element={<LoginPage />} />
      <Route path="/admin/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/admin/reset-password" element={<ResetPasswordPage />} />
      <Route path="/admin/reset-password/:token" element={<ResetPasswordPage />} />
      <Route path="/unsubscribe" element={<UnsubscribePage />} />

      {/* Mandatory Password Change Route (accessible when mustChangePassword is true) */}
      <Route
        path="/admin/change-password"
        element={<ChangePasswordPage />}
      />

      {/* Protected Admin Surface */}
      <Route
        path="/admin"
        element={
          <RequireAuth>
            <AdminLayout />
          </RequireAuth>
        }
      >
        {/* Default /admin redirect */}
        <Route index element={<Navigate to="/admin/dashboard" replace />} />

        {/* 1. Dashboard */}
        <Route
          path="dashboard"
          element={
            <RequirePermission permission="dashboard:read">
              <DashboardPage />
            </RequirePermission>
          }
        />

        {/* 2. Members Directory */}
        <Route
          path="members"
          element={
            <RequirePermission permission="members:read">
              <MembersListPage />
            </RequirePermission>
          }
        />

        {/* 3. Subscriptions & Plans */}
        <Route
          path="subscriptions"
          element={
            <RequirePermission permission="subscriptions:read">
              <SubscriptionsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="subscriptions/plans"
          element={
            <RequirePermission permission="subscriptions:read">
              <PlansPage />
            </RequirePermission>
          }
        />

        {/* 4. Payments & Receipts */}
        <Route
          path="payments"
          element={
            <RequirePermission permission="payments:read">
              <PaymentsListPage />
            </RequirePermission>
          }
        />

        {/* 5. Accounts Ledger & Financial Summary */}
        <Route
          path="accounts"
          element={
            <RequirePermission permission={['accounts:read', 'project_expense_create']}>
              <LedgerListPage />
            </RequirePermission>
          }
        />
        <Route
          path="accounts/summary"
          element={
            <RequirePermission permission="accounts:read">
              <AccountsSummaryPage />
            </RequirePermission>
          }
        />

        {/* 6. Projects Hub */}
        <Route
          path="projects"
          element={
            <RequirePermission permission="projects:read">
              <ProjectsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="projects/:id"
          element={
            <RequirePermission permission="projects:read">
              <ProjectDetailPage />
            </RequirePermission>
          }
        />

        {/* 7. Meeting Records */}
        <Route
          path="meetings"
          element={
            <RequirePermission permission="meetings:read">
              <MeetingsListPage />
            </RequirePermission>
          }
        />
        <Route
          path="meetings/:id"
          element={
            <RequirePermission permission="meetings:read">
              <MeetingDetailPage />
            </RequirePermission>
          }
        />

        {/* 8. Dynamic Pages */}
        <Route
          path="pages"
          element={
            <RequirePermission permission="pages:read">
              <PagesListPage />
            </RequirePermission>
          }
        />

        {/* 9. News Articles */}
        <Route
          path="news"
          element={
            <RequirePermission permission="news:read">
              <NewsListPage />
            </RequirePermission>
          }
        />

        {/* 10. Public Enquiries Inbox */}
        <Route
          path="enquiries"
          element={
            <RequirePermission permission="enquiries:read">
              <EnquiriesInboxPage />
            </RequirePermission>
          }
        />

        {/* 11. User Administration */}
        <Route
          path="users"
          element={
            <RequirePermission permission="users:read">
              <UsersListPage />
            </RequirePermission>
          }
        />

        {/* 12. Club Settings */}
        <Route
          path="settings"
          element={
            <RequirePermission permission="settings:read">
              <SettingsPage />
            </RequirePermission>
          }
        />

        {/* Unknown admin route -> 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Global Fallback Redirects */}
      <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

export default App;
