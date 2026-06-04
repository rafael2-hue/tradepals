"use client";

import { useState } from "react";

type FeedbackType = "feedback" | "feature" | "complaint";

const feedbackTypes = [
  { id: "feedback" as FeedbackType, label: "General Feedback", icon: "💬" },
  { id: "feature" as FeedbackType, label: "Feature Request", icon: "💡" },
  { id: "complaint" as FeedbackType, label: "Report an Issue", icon: "⚠️" },
];

export default function PanelFeedback() {
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("feedback");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const canSubmit = message.length >= 10;

  const handleSubmit = () => {
    if (canSubmit) {
      setSubmitted(true);
    }
  };

  const resetForm = () => {
    setMessage("");
    setName("");
    setEmail("");
    setFeedbackType("feedback");
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div className="max-w-[600px] mx-auto px-6 py-16">
        <div className="text-center">
          <div className="w-20 h-20 bg-status-success rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="text-4xl text-white">✓</span>
          </div>
          <h1 className="text-[28px] font-bold text-text-primary mb-4">Thank You!</h1>
          <p className="text-[16px] text-text-secondary mb-8">
            Your feedback has been submitted. We appreciate you taking the time to help us improve.
          </p>
          <button
            onClick={resetForm}
            className="px-8 py-4 rounded-xl border border-border-default text-[16px] font-semibold text-text-primary bg-white hover:bg-bg-secondary transition-colors"
          >
            Send More Feedback
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[700px] mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-[24px] font-bold text-text-primary mb-2">Feedback</h1>
        <p className="text-[15px] text-text-secondary">
          Your feedback helps us improve. Tell us what&apos;s working and what could be better.
        </p>
      </div>

      {/* Feedback Type */}
      <div className="mb-6">
        <label className="block text-[14px] font-semibold text-text-secondary uppercase tracking-wide mb-3">
          What type of feedback?
        </label>
        <div className="grid grid-cols-3 gap-3">
          {feedbackTypes.map((type) => (
            <button
              key={type.id}
              onClick={() => setFeedbackType(type.id)}
              className={`p-4 rounded-xl border-2 text-center transition-all ${
                feedbackType === type.id
                  ? "border-primary bg-primary-bg"
                  : "border-border-light bg-white hover:border-border-default"
              }`}
            >
              <span className="text-2xl block mb-2">{type.icon}</span>
              <span className={`text-[13px] ${feedbackType === type.id ? "font-semibold text-primary" : "text-text-secondary"}`}>
                {type.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Message */}
      <div className="mb-6">
        <label className="block text-[14px] font-semibold text-text-secondary uppercase tracking-wide mb-3">
          Your Message
        </label>
        <div className="bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us what's on your mind..."
            rows={6}
            className="w-full p-4 text-[16px] text-text-primary border-none resize-none focus:outline-none"
          />
        </div>
        <p className="text-[13px] text-text-tertiary mt-2 text-right">
          {message.length < 10
            ? `${10 - message.length} more characters needed`
            : `${message.length} characters`}
        </p>
      </div>

      {/* Contact Details */}
      <div className="mb-8">
        <label className="block text-[14px] font-semibold text-text-secondary uppercase tracking-wide mb-3">
          Contact Details (Optional)
        </label>
        <div className="bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
          <div className="p-4 border-b border-border-light">
            <label className="block text-[13px] font-medium text-text-secondary mb-2">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full text-[16px] text-text-primary border-none focus:outline-none"
            />
          </div>
          <div className="p-4">
            <label className="block text-[13px] font-medium text-text-secondary mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email for a response"
              className="w-full text-[16px] text-text-primary border-none focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Submit */}
      <button
        onClick={handleSubmit}
        disabled={!canSubmit}
        className={`w-full px-6 py-4 rounded-xl text-[16px] font-semibold text-white transition-colors ${
          canSubmit
            ? "bg-primary hover:bg-primary-dark"
            : "bg-border-light cursor-not-allowed"
        }`}
      >
        Submit Feedback
      </button>
    </div>
  );
}
