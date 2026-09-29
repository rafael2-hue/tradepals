"use client";

import type { PanelId } from "./AppShell";

interface SidebarProps {
  activePanel: PanelId;
  onNavigate: (id: PanelId) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

interface NavItem {
  id: PanelId;
  label: string;
  icon: string;
}

const navItems: NavItem[] = [
  { id: "dashboard", label: "Home", icon: "🏠" },
  { id: "quote", label: "Get a Quote", icon: "📝" },
  { id: "support", label: "Support", icon: "💬" },
  { id: "feedback", label: "Feedback", icon: "⭐" },
  { id: "settings", label: "Settings", icon: "⚙️" },
];

export default function Sidebar({ activePanel, onNavigate, mobileOpen, onMobileClose }: SidebarProps) {
  const content = (
    <div className="flex flex-col h-full w-[260px] bg-bg-sidebar">
      {/* Header */}
      <div className="px-5 py-5 border-b border-white/10">
        <button
          onClick={() => onNavigate("dashboard")}
          className="flex items-center gap-3 hover:opacity-80 transition-opacity"
        >
          <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center">
            <span className="text-white text-lg">⚡</span>
          </div>
          <span className="text-[17px] font-semibold text-white">ABC Electrical</span>
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4">
        <div className="space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 text-left px-4 py-3 rounded-lg text-[15px] transition-all ${
                activePanel === item.id
                  ? "bg-white/10 text-white font-medium"
                  : "text-white/60 hover:text-white hover:bg-white/5"
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-white/10">
        <p className="text-[12px] text-white/40">
          Powered by TradePals
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden lg:block shrink-0">
        {content}
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={onMobileClose} />
          <div className="relative h-full">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
