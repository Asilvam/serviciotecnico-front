import ServiceBusinessProvider from './components/ServiceBusinessProvider.tsx'
import ServiceBusinessPage from './pages/ServiceBusinessPage.tsx'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import './App.css'
import App from './App.tsx'
import { ProtectedRoute } from './auth/ProtectedRoute.tsx'
import { PublicOnlyRoute } from './auth/PublicOnlyRoute.tsx'
import DashboardPage from './pages/DashboardPage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import CustomersPage from './pages/CustomersPage.tsx'
import TechniciansPage from './pages/TechniciansPage.tsx'
import ProductsPage from './pages/ProductsPage.tsx'
import UsersPage from './pages/UsersPage.tsx'
import ServiceOrdersPage from './pages/ServiceOrdersPage.tsx'
import TrackingPage from './pages/TrackingPage.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ServiceBusinessProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/tracking/:token" element={<TrackingPage />} />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin', 'receptionist', 'technician']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers"
            element={
              <ProtectedRoute allowedRoles={['admin', 'receptionist']}>
                <CustomersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/technicians"
            element={
              <ProtectedRoute allowedRoles={['admin', 'receptionist']}>
                <TechniciansPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/products"
            element={
              <ProtectedRoute allowedRoles={['admin', 'receptionist', 'technician']}>
                <ProductsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/service-orders"
            element={
              <ProtectedRoute allowedRoles={['admin', 'receptionist', 'technician']}>
                <ServiceOrdersPage />
              </ProtectedRoute>
            }
          />
          <Route path="/service-business" element={
            <ProtectedRoute allowedRoles={['admin']}><ServiceBusinessPage /></ProtectedRoute>
          } />
          <Route
            path="/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </ServiceBusinessProvider>
    </BrowserRouter>
  </StrictMode>,
)
