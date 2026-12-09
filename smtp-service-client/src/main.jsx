import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import "./index.css";
import { queryClient } from "./lib/query-client";
import { AuthProvider } from "./context/AuthContext";
import { ApiKeyProvider } from "./context/ApiKeyContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AppCredentialsProvider } from "./context/AppCredentialsContext";
import { EmailTemplateProvider } from "./context/EmailTemplateContext";

ReactDOM.createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthProvider>
        <ApiKeyProvider>
          <ThemeProvider>
            <AppCredentialsProvider>
              <EmailTemplateProvider>
                <App />
              </EmailTemplateProvider>
            </AppCredentialsProvider>
          </ThemeProvider>
        </ApiKeyProvider>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);
