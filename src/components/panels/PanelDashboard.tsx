"use client";

import type { PanelId } from "../AppShell";

interface PanelDashboardProps {
  onNavigate: (id: PanelId) => void;
}

interface ActionCardProps {
  icon: string;
  title: string;
  description: string;
  onClick: () => void;
}

function ActionCard({ icon, title, description, onClick }: ActionCardProps) {
  return (
    <button
      onClick={onClick}
      className="flex items-start gap-4 bg-white rounded-xl p-5 shadow-sm border border-border-light hover:border-primary hover:shadow-md transition-all text-left"
    >
      <span className="text-2xl">{icon}</span>
      <div>
        <h3 className="text-[15px] font-semibold text-primary">{title}</h3>
        <p className="text-[14px] text-text-secondary mt-1">{description}</p>
      </div>
    </button>
  );
}

export default function PanelDashboard({ onNavigate }: PanelDashboardProps) {
  return (
    <div className="max-w-[900px] mx-auto px-6 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="text-[14px] text-text-secondary">Welcome back</p>
          <h1 className="text-[28px] font-bold text-text-primary mt-1">ABC Electrical</h1>
        </div>
        <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center">
          <span className="text-white text-lg font-semibold">AE</span>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-border-light">
          <p className="text-[40px] font-bold text-primary">3</p>
          <p className="text-[14px] text-text-secondary mt-1">Pending Quotes</p>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm border border-border-light">
          <p className="text-[40px] font-bold text-primary">12</p>
          <p className="text-[14px] text-text-secondary mt-1">Requests This Week</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-8">
        <h2 className="text-[18px] font-semibold text-text-primary mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ActionCard
            icon="📝"
            title="Request a Quote"
            description="Get pricing for electrical work"
            onClick={() => onNavigate("quote")}
          />
          <ActionCard
            icon="📋"
            title="View History"
            description="See your past quotes"
            onClick={() => {}}
          />
          <ActionCard
            icon="💬"
            title="Contact Support"
            description="Get help from our team"
            onClick={() => onNavigate("support")}
          />
        </div>
      </div>

      {/* Recent Activity */}
      <div>
        <h2 className="text-[18px] font-semibold text-text-primary mb-4">Recent Activity</h2>
        <div className="bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
          <div className="flex items-center gap-4 p-5 border-b border-border-light">
            <div className="w-3 h-3 rounded-full bg-status-info" />
            <div className="flex-1">
              <p className="text-[15px] font-medium text-text-primary">Quote request submitted</p>
              <p className="text-[13px] text-text-secondary">2 Feb 2026, 14:30</p>
            </div>
            <span className="text-[12px] font-semibold text-status-info bg-primary-bg px-3 py-1 rounded-full">
              Pending
            </span>
          </div>
          <div className="flex items-center gap-4 p-5 border-b border-border-light">
            <div className="w-3 h-3 rounded-full bg-status-success" />
            <div className="flex-1">
              <p className="text-[15px] font-medium text-text-primary">Quote received</p>
              <p className="text-[13px] text-text-secondary">28 Jan 2026, 09:15</p>
            </div>
            <span className="text-[12px] font-semibold text-status-success bg-green-50 px-3 py-1 rounded-full">
              Complete
            </span>
          </div>
          <div className="flex items-center gap-4 p-5">
            <div className="w-3 h-3 rounded-full bg-status-success" />
            <div className="flex-1">
              <p className="text-[15px] font-medium text-text-primary">Work completed</p>
              <p className="text-[13px] text-text-secondary">15 Jan 2026, 16:00</p>
            </div>
            <span className="text-[12px] font-semibold text-status-success bg-green-50 px-3 py-1 rounded-full">
              Complete
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
