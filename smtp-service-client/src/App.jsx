import React from "react";
import { Routes, Route } from "react-router-dom";
import VerifyAccount from "./pages/VerifyAccount";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";
import ProtectedRoute from "./pages/ProtectedRoute";
import ApiKeys from "./pages/ApiKeys";
import AppCredentials from "./pages/AppCredentials";
import QuickStart from "./pages/QuickStart";
import EmailTemplateBuilder from "./pages/EmailTemplateBuilder";
import EmailTemplate from "./pages/EmailTemplate";
import Documentations from "./pages/Documentations";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import { InformationPage, SystemStatus } from "./pages/InformationPage";
import { Toaster } from "@/components/ui/sonner";
import SiteHeader from "@/components/site/header";
import SiteFooter from "@/components/site/footer";

const App = () => {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <SiteHeader />
      <Toaster position="top-right" richColors />

      <main className="flex-grow pt-16">
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify/:token" element={<VerifyAccount />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/quick-start" element={<QuickStart />} />
          <Route path="/email-template" element={<EmailTemplate />} />
          <Route path="/docs" element={<Documentations />} />
          <Route path="/privacy" element={<InformationPage type="/privacy" />} />
          <Route path="/terms" element={<InformationPage type="/terms" />} />
          <Route path="/status" element={<SystemStatus />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/apikeys" element={<ApiKeys />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/app-credentials" element={<AppCredentials />} />
            <Route path="/create-template" element={<EmailTemplateBuilder />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <SiteFooter />
    </div>
  );
};

export default App;
