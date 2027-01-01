import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Footer } from './components/Footer';
import { BackToTop, PageTransition } from './components/Motion';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { LocaleProvider } from './context/LocaleContext';
import { HomePage } from './pages/HomePage';

const PropertiesPage = lazy(() =>
  import('./pages/PropertiesPage').then((m) => ({ default: m.PropertiesPage })),
);
const PropertyDetailPage = lazy(() =>
  import('./pages/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage })),
);
const ServicesPage = lazy(() =>
  import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage })),
);
const AgentsPage = lazy(() =>
  import('./pages/AgentsPage').then((m) => ({ default: m.AgentsPage })),
);
const AgentProfilePage = lazy(() =>
  import('./pages/AgentProfilePage').then((m) => ({ default: m.AgentProfilePage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const BlogPage = lazy(() =>
  import('./pages/BlogPage').then((m) => ({ default: m.BlogPage })),
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })),
);
const CustomerDashboard = lazy(() =>
  import('./pages/CustomerDashboard').then((m) => ({ default: m.CustomerDashboard })),
);
const AgentDashboard = lazy(() =>
  import('./pages/AgentDashboard').then((m) => ({ default: m.AgentDashboard })),
);
const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);

function RouteFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="h-10 w-56 rounded-md skeleton-shimmer" />
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="h-72 rounded-lg border border-[#EAEAEA] skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}

function AppLayout() {
  const { pathname } = useLocation();
  const isStandaloneShell =
    pathname.startsWith('/admin') || pathname === '/login' || pathname === '/register';

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F8F6] text-[#111111]">
      {!isStandaloneShell && <Navbar />}
      <div className="flex-1 min-w-0">
        <PageTransition>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/properties" element={<PropertiesPage />} />
              <Route path="/properties/:idOrSlug" element={<PropertyDetailPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/agents" element={<AgentsPage />} />
              <Route path="/agents/:idOrSlug" element={<AgentProfilePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/blog" element={<BlogPage />} />
              <Route path="/blog/:slug" element={<BlogPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/register" element={<AuthPage />} />
              <Route path="/dashboard" element={<CustomerDashboard />} />
              <Route path="/agent" element={<AgentDashboard />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </PageTransition>
      </div>
      {!isStandaloneShell && <Footer />}
      {!isStandaloneShell && <BackToTop />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LocaleProvider>
        <AuthProvider>
          <AppLayout />
        </AuthProvider>
      </LocaleProvider>
    </BrowserRouter>
  );
}
