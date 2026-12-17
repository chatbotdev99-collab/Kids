import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import {
  AdminOrdersPage,
  AdminProductsPage,
  AdminRecommendationsPage,
} from '../pages/admin/AdminCatalogAndOrders'
import {
  AdminDashboardPage,
  AdminQuestionnairesPage,
  AdminQuestionsPage,
  AdminScoringPage,
} from '../pages/admin/AdminOverviewAndQuestionnaires'
import {
  AdminAuditLogsPage,
  AdminContentPage,
  AdminUsersPage,
} from '../pages/admin/AdminSystemPages'
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
} from '../pages/auth/AuthPages'
import { AssessmentPage } from '../pages/parent/AssessmentPage'
import {
  CheckoutPage,
  OrdersPage,
} from '../pages/parent/CheckoutAndOrdersPages'
import {
  ChildDetailPage,
  ChildrenListPage,
  NewChildPage,
} from '../pages/parent/ChildrenPages'
import { ParentDashboardPage } from '../pages/parent/DashboardPage'
import {
  ParentProductDetailPage,
  ParentProductsPage,
} from '../pages/parent/ParentProductsPage'
import { PremiumReportPage } from '../pages/parent/PremiumReportPage'
import { ResultPage } from '../pages/parent/ResultPage'
import { SettingsPage } from '../pages/parent/SettingsPage'
import { AboutAssessmentPage } from '../pages/public/AboutAssessmentPage'
import { FaqPage } from '../pages/public/FaqPage'
import { LandingPage } from '../pages/public/LandingPage'
import { PrivacyPage, TermsPage } from '../pages/public/LegalPages'
import {
  PublicProductDetailPage,
  PublicProductsPage,
} from '../pages/public/PublicProductsPage'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Memuat sesi...
      </div>
    )
  }
  if (!user) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname)}`}
        replace
      />
    )
  }
  return <>{children}</>
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Memuat sesi admin...
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin' && user.role !== 'super_admin') {
    return <Navigate to="/app/dashboard" replace />
  }
  return <>{children}</>
}

export function AppRouter() {
  return (
    <Routes>
      {/* Website Publik */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/tentang-asesmen" element={<AboutAssessmentPage />} />
      <Route path="/produk" element={<PublicProductsPage />} />
      <Route path="/produk/:slug" element={<PublicProductDetailPage />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Area Orang Tua */}
      <Route
        path="/app/dashboard"
        element={
          <RequireAuth>
            <ParentDashboardPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/children"
        element={
          <RequireAuth>
            <ChildrenListPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/children/new"
        element={
          <RequireAuth>
            <NewChildPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/children/:id"
        element={
          <RequireAuth>
            <ChildDetailPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/assessment/:attemptId"
        element={
          <RequireAuth>
            <AssessmentPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/results/:resultId"
        element={
          <RequireAuth>
            <ResultPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/reports/:resultId"
        element={
          <RequireAuth>
            <PremiumReportPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/products"
        element={
          <RequireAuth>
            <ParentProductsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/products/:slug"
        element={
          <RequireAuth>
            <ParentProductDetailPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/checkout/:orderId"
        element={
          <RequireAuth>
            <CheckoutPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/orders"
        element={
          <RequireAuth>
            <OrdersPage />
          </RequireAuth>
        }
      />
      <Route
        path="/app/settings"
        element={
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        }
      />

      {/* Area Admin */}
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminDashboardPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/questionnaires"
        element={
          <RequireAdmin>
            <AdminQuestionnairesPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/questions"
        element={
          <RequireAdmin>
            <AdminQuestionsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/scoring"
        element={
          <RequireAdmin>
            <AdminScoringPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/recommendations"
        element={
          <RequireAdmin>
            <AdminRecommendationsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/products"
        element={
          <RequireAdmin>
            <AdminProductsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/orders"
        element={
          <RequireAdmin>
            <AdminOrdersPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/content"
        element={
          <RequireAdmin>
            <AdminContentPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/users"
        element={
          <RequireAdmin>
            <AdminUsersPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/audit-logs"
        element={
          <RequireAdmin>
            <AdminAuditLogsPage />
          </RequireAdmin>
        }
      />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
