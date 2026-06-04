"use client";

import { useState } from "react";

interface SettingRowProps {
  icon: string;
  title: string;
  value?: string;
  onClick?: () => void;
}

function SettingRow({ icon, title, value, onClick }: SettingRowProps) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className="w-full flex items-center gap-4 p-4 border-b border-border-light last:border-b-0 hover:bg-bg-secondary transition-colors disabled:hover:bg-transparent text-left"
    >
      <span className="text-xl">{icon}</span>
      <span className="flex-1 text-[15px] text-text-primary">{title}</span>
      {value && <span className="text-[15px] text-text-secondary">{value}</span>}
      {onClick && <span className="text-text-tertiary">›</span>}
    </button>
  );
}

interface ToggleRowProps {
  icon: string;
  title: string;
  checked: boolean;
  onChange: () => void;
}

function ToggleRow({ icon, title, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center gap-4 p-4 border-b border-border-light last:border-b-0">
      <span className="text-xl">{icon}</span>
      <span className="flex-1 text-[15px] text-text-primary">{title}</span>
      <button
        onClick={onChange}
        className={`relative w-12 h-6 rounded-full transition-colors ${
          checked ? "bg-primary" : "bg-border-light"
        }`}
      >
        <div
          className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
            checked ? "translate-x-7" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export default function PanelSettings() {
  const [notifications, setNotifications] = useState(true);
  const [emailUpdates, setEmailUpdates] = useState(true);

  return (
    <div className="max-w-[700px] mx-auto px-6 py-8">
      <h1 className="text-[24px] font-bold text-text-primary mb-8">Settings</h1>

      {/* Account */}
      <div className="mb-8">
        <h2 className="text-[14px] font-semibold text-text-secondary uppercase tracking-wide mb-3">Account</h2>
        <div className="bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
          <SettingRow icon="👤" title="Your Details" onClick={() => {}} />
          <SettingRow icon="📍" title="Saved Addresses" onClick={() => {}} />
          <SettingRow icon="📋" title="Quote History" onClick={() => {}} />
        </div>
      </div>

      {/* Notifications */}
      <div className="mb-8">
        <h2 className="text-[14px] font-semibold text-text-secondary uppercase tracking-wide mb-3">Notifications</h2>
        <div className="bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
          <ToggleRow
            icon="🔔"
            title="Push Notifications"
            checked={notifications}
            onChange={() => setNotifications(!notifications)}
          />
          <ToggleRow
            icon="✉️"
            title="Email Updates"
            checked={emailUpdates}
            onChange={() => setEmailUpdates(!emailUpdates)}
          />
        </div>
        <p className="text-[13px] text-text-secondary mt-3">
          We&apos;ll only send important updates about your quotes and appointments.
        </p>
      </div>

      {/* About */}
      <div className="mb-8">
        <h2 className="text-[14px] font-semibold text-text-secondary uppercase tracking-wide mb-3">About</h2>
        <div className="bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
          <SettingRow icon="📄" title="Terms of Service" onClick={() => {}} />
          <SettingRow icon="🔒" title="Privacy Policy" onClick={() => {}} />
          <SettingRow icon="ℹ️" title="App Version" value="1.0.0" />
        </div>
      </div>

      {/* Sign Out */}
      <button className="w-full bg-white rounded-xl shadow-sm border border-border-light p-4 text-[15px] font-semibold text-status-error hover:bg-red-50 transition-colors">
        Sign Out
      </button>

      {/* Footer */}
      <div className="text-center mt-8">
        <p className="text-[14px] font-medium text-text-secondary">ABC Electrical Services</p>
        <p className="text-[12px] text-text-tertiary mt-1">Powered by TradePals</p>
      </div>
    </div>
  );
}
