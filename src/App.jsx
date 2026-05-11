import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Home from './components/Home.jsx'
import EnergyImportance from './components/EnergyImportance.jsx'
import EnergyActionPlan from './components/EnergyActionPlan.jsx'
import SignIn from './components/SignIn.jsx'
import SignUp from './components/SignUp.jsx'
import {
  ContactSalesPage,
  DemoBookingPage,
  FAQPage,
  IntegrationsPage,
  CaseStudyDetailPage,
  PricingPage,
  ProductPage,
  ResourcesPage,
  ROICalculatorPage,
  StoriesPage,
  WhyUsPage
} from './components/PreLoginProductPages.jsx'
import Dashboard from './components/Dashboard.jsx'
import DataManagement from './components/DataManagement.jsx'
import EnergyUsage from './components/EnergyUsage.jsx'
import Optimization from './components/Optimization.jsx'
import Reports from './components/Reports.jsx'
import Devices from './components/Devices.jsx'
import Alerts from './components/Alerts.jsx'
import EnterpriseManagement from './components/EnterpriseManagement.jsx'
import Settings from './components/Settings.jsx'
import OwnerConsole from './components/OwnerConsole.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { DataProvider } from './contexts/DataContext.jsx'
import { LanguageProvider } from './contexts/LanguageContext.jsx'

function App() {
  return (
    <LanguageProvider>
      <DataProvider>
        <Router>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/why-energy-saving" element={<EnergyImportance />} />
            <Route path="/energy-action-plan" element={<EnergyActionPlan />} />
            <Route path="/product" element={<ProductPage />} />
            <Route path="/integrations" element={<IntegrationsPage />} />
            <Route path="/stories" element={<StoriesPage />} />
            <Route path="/case-study" element={<CaseStudyDetailPage />} />
            <Route path="/solutions" element={<StoriesPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/implementation" element={<IntegrationsPage />} />
            <Route path="/roi-calculator" element={<ROICalculatorPage />} />
            <Route path="/book-demo" element={<DemoBookingPage />} />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/why-us" element={<WhyUsPage />} />
            <Route path="/security" element={<ResourcesPage />} />
            <Route path="/faq" element={<FAQPage />} />
            <Route path="/contact-sales" element={<ContactSalesPage />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/owner-console" element={<OwnerConsole />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/data-management" element={<DataManagement />} />
              <Route path="/energy-usage" element={<EnergyUsage />} />
              <Route path="/optimization" element={<Optimization />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/devices" element={<Devices />} />
              <Route path="/alerts" element={<Alerts />} />
              <Route path="/enterprise-management" element={<EnterpriseManagement />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
          </Routes>
        </Router>
      </DataProvider>
    </LanguageProvider>
  )
}

export default App
