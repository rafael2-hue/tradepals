"use client";

import { useState } from "react";
import Sidebar from "./Sidebar";
import PanelDashboard from "./panels/PanelDashboard";
import PanelQuote from "./panels/PanelQuote";
import PanelSupport from "./panels/PanelSupport";
import PanelFeedback from "./panels/PanelFeedback";
import PanelSettings from "./panels/PanelSettings";

export type PanelId = "dashboard" | "quote" | "support" | "feedback" | "settings";

export default function AppShell() {
  const [activePanel, setActivePanel] = useState<PanelId>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function navigate(id: PanelId) {
    setActivePanel(id);
    setSidebarOpen(false);
  }

  function renderPanel() {
    switch (activePanel) {
      case "dashboard":
        return <PanelDashboard onNavigate={navigate} />;
      case "quote":
        return <PanelQuote />;
      case "support":
        return <PanelSupport />;
      case "feedback":
        return <PanelFeedback />;
      case "settings":
        return <PanelSettings />;
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-bg-page">
      {/* Sidebar */}
      <Sidebar
        activePanel={activePanel}
        onNavigate={navigate}
        mobileOpen={sidebarOpen}
        onMobileClose={() => setSidebarOpen(false)}
      />

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {/* Mobile header */}
        <div className="lg:hidden sticky top-0 z-40 bg-bg-sidebar px-4 py-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-white">⚡</span>
            </div>
            <span className="text-[16px] font-semibold text-white">ABC Electrical</span>
          </div>
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 text-white/80 hover:text-white transition-colors"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          </button>
        </div>

        {renderPanel()}
      </main>
    </div>
  );
}
