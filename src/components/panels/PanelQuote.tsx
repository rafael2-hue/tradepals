"use client";

import { useState } from "react";

type Step = 1 | 2 | 3 | 4 | 5;

const serviceOptions = [
  { id: "rewire", label: "Full or partial rewire", icon: "🔌" },
  { id: "fusebox", label: "Fuse box / consumer unit", icon: "📦" },
  { id: "lighting", label: "Lighting installation", icon: "💡" },
  { id: "sockets", label: "Sockets and switches", icon: "🔘" },
  { id: "eicr", label: "EICR / electrical inspection", icon: "📋" },
  { id: "ev", label: "EV charger installation", icon: "🚗" },
  { id: "other", label: "Other electrical work", icon: "⚡" },
];

const urgencyOptions = [
  { id: "emergency", label: "Emergency (within 24 hours)", icon: "🚨" },
  { id: "soon", label: "As soon as possible", icon: "⏰" },
  { id: "week", label: "Within the next week", icon: "📅" },
  { id: "flexible", label: "Flexible / not urgent", icon: "✓" },
];

const propertyOptions = [
  { id: "house", label: "House" },
  { id: "flat", label: "Flat / apartment" },
  { id: "bungalow", label: "Bungalow" },
  { id: "commercial", label: "Commercial property" },
];

interface OptionCardProps {
  icon?: string;
  label: string;
  selected: boolean;
  onClick: () => void;
}

function OptionCard({ icon, label, selected, onClick }: OptionCardProps) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-left ${
        selected
          ? "border-primary bg-primary-bg"
          : "border-border-light bg-white hover:border-border-default"
      }`}
    >
      {icon && <span className="text-xl">{icon}</span>}
      <span className={`flex-1 text-[15px] ${selected ? "font-semibold text-primary" : "text-text-primary"}`}>
        {label}
      </span>
      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
        selected ? "border-primary" : "border-border-default"
      }`}>
        {selected && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
      </div>
    </button>
  );
}

export default function PanelQuote() {
  const [step, setStep] = useState<Step>(1);
  const [selectedService, setSelectedService] = useState("");
  const [urgency, setUrgency] = useState("");
  const [property, setProperty] = useState("");
  const [description, setDescription] = useState("");
  const [postcode, setPostcode] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const totalSteps = 5;

  const canContinue = () => {
    switch (step) {
      case 1: return selectedService !== "";
      case 2: return urgency !== "";
      case 3: return property !== "" && postcode.length >= 5;
      case 4: return description.length >= 10;
      case 5: return name !== "" && (phone !== "" || email !== "");
      default: return false;
    }
  };

  const handleContinue = () => {
    if (step < 5) setStep((step + 1) as Step);
  };

  const handleBack = () => {
    if (step > 1) setStep((step - 1) as Step);
  };

  const handleSubmit = () => {
    setSubmitted(true);
  };

  const resetForm = () => {
    setStep(1);
    setSelectedService("");
    setUrgency("");
    setProperty("");
    setDescription("");
    setPostcode("");
    setName("");
    setPhone("");
    setEmail("");
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div className="max-w-[600px] mx-auto px-6 py-16">
        <div className="text-center">
          <div className="w-20 h-20 bg-status-success rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="text-4xl text-white">✓</span>
          </div>
          <h1 className="text-[28px] font-bold text-text-primary mb-4">Request Submitted!</h1>
          <p className="text-[16px] text-text-secondary mb-8">
            We&apos;ve received your quote request. You&apos;ll hear from us within 24 hours.
          </p>
          <button
            onClick={resetForm}
            className="bg-primary text-white px-8 py-4 rounded-xl text-[16px] font-semibold hover:bg-primary-dark transition-colors"
          >
            Submit Another Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[700px] mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[24px] font-bold text-text-primary">Get a Quote</h1>
      </div>

      {/* Progress */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-border-light mb-6">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[14px] text-text-secondary">Step {step} of {totalSteps}</span>
          <span className="text-[14px] font-medium text-primary">{Math.round((step / totalSteps) * 100)}%</span>
        </div>
        <div className="h-2 bg-border-light rounded-full overflow-hidden">
          <div
            className="h-2 bg-primary rounded-full transition-all duration-300"
            style={{ width: `${(step / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      {/* Form Card */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-border-light mb-6">
        {step === 1 && (
          <>
            <h2 className="text-[20px] font-semibold text-text-primary mb-2">What type of work do you need?</h2>
            <p className="text-[15px] text-text-secondary mb-6">Select one option</p>
            <div className="space-y-3">
              {serviceOptions.map((opt) => (
                <OptionCard
                  key={opt.id}
                  icon={opt.icon}
                  label={opt.label}
                  selected={selectedService === opt.id}
                  onClick={() => setSelectedService(opt.id)}
                />
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-[20px] font-semibold text-text-primary mb-2">How urgent is the work?</h2>
            <p className="text-[15px] text-text-secondary mb-6">This helps us prioritize your request</p>
            <div className="space-y-3">
              {urgencyOptions.map((opt) => (
                <OptionCard
                  key={opt.id}
                  icon={opt.icon}
                  label={opt.label}
                  selected={urgency === opt.id}
                  onClick={() => setUrgency(opt.id)}
                />
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="text-[20px] font-semibold text-text-primary mb-6">Property Details</h2>

            <label className="block text-[14px] font-semibold text-text-primary mb-3">Property Type</label>
            <div className="space-y-3 mb-6">
              {propertyOptions.map((opt) => (
                <OptionCard
                  key={opt.id}
                  label={opt.label}
                  selected={property === opt.id}
                  onClick={() => setProperty(opt.id)}
                />
              ))}
            </div>

            <label className="block text-[14px] font-semibold text-text-primary mb-2">Postcode</label>
            <input
              type="text"
              value={postcode}
              onChange={(e) => setPostcode(e.target.value.toUpperCase())}
              placeholder="e.g. SW1A 1AA"
              className="w-full border border-border-input rounded-xl px-4 py-3 text-[16px] text-text-primary"
            />
          </>
        )}

        {step === 4 && (
          <>
            <h2 className="text-[20px] font-semibold text-text-primary mb-2">Describe the Work</h2>
            <p className="text-[15px] text-text-secondary mb-6">The more detail, the more accurate your quote</p>

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you need done..."
              rows={6}
              className="w-full border border-border-input rounded-xl px-4 py-3 text-[16px] text-text-primary resize-none"
            />
            <p className="text-[13px] text-text-tertiary mt-2 text-right">{description.length} characters</p>
          </>
        )}

        {step === 5 && (
          <>
            <h2 className="text-[20px] font-semibold text-text-primary mb-2">Your Contact Details</h2>
            <p className="text-[15px] text-text-secondary mb-6">We&apos;ll send your quote here</p>

            <div className="space-y-4">
              <div>
                <label className="block text-[14px] font-semibold text-text-primary mb-2">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full border border-border-input rounded-xl px-4 py-3 text-[16px] text-text-primary"
                />
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-text-primary mb-2">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Enter your phone number"
                  className="w-full border border-border-input rounded-xl px-4 py-3 text-[16px] text-text-primary"
                />
              </div>
              <div>
                <label className="block text-[14px] font-semibold text-text-primary mb-2">Email (optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full border border-border-input rounded-xl px-4 py-3 text-[16px] text-text-primary"
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Buttons */}
      <div className="flex gap-3">
        {step > 1 && (
          <button
            onClick={handleBack}
            className="px-6 py-4 rounded-xl border border-border-default text-[16px] font-semibold text-text-primary bg-white hover:bg-bg-secondary transition-colors"
          >
            Back
          </button>
        )}
        <button
          onClick={step === 5 ? handleSubmit : handleContinue}
          disabled={!canContinue()}
          className={`flex-1 px-6 py-4 rounded-xl text-[16px] font-semibold text-white transition-colors ${
            canContinue()
              ? "bg-primary hover:bg-primary-dark"
              : "bg-border-light cursor-not-allowed"
          }`}
        >
          {step === 5 ? "Submit Request" : "Continue"}
        </button>
      </div>
    </div>
  );
}
