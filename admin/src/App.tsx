import { Navigate, Route, Routes } from 'react-router-dom'
import { Loading } from './components'
import { useQuery } from '@tanstack/react-query'
import { api, session, type AuthUser } from './api'
import { AdminShell } from './layout/AdminShell'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { OrganizationsPage } from './pages/OrganizationsPage'
import { SeasonsPage } from './pages/SeasonsPage'
import { RegistrationsPage } from './pages/RegistrationsPage'
import { RegistrationDetailPage } from './pages/RegistrationDetailPage'

function RequireAuth() {
  const token = session.token()
  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api<AuthUser>('/api/auth/me'),
    enabled: Boolean(token),
    retry: false,
  })
  if (!token) return <Navigate to="/login" replace />
  if (me.isLoading) return <Loading label="Loading administration…" />
  if (me.isError || !me.data) return <Navigate to="/login" replace />
  return <AdminShell user={me.data.data} />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route index element={<DashboardPage />} />
        <Route path="organizations" element={<OrganizationsPage />} />
        <Route path="seasons" element={<SeasonsPage />} />
        <Route path="registrations" element={<RegistrationsPage />} />
        <Route path="registrations/:id" element={<RegistrationDetailPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
