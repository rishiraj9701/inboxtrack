'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  ApplicationPlatform,
  ApplicationStatus,
  CreateApplicationInput,
} from '@/types/application';
import { PLATFORM_LABELS, STATUS_LABELS } from '@/lib/utils';

interface AddApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (input: CreateApplicationInput) => Promise<void>;
}

export function AddApplicationModal({
  isOpen,
  onClose,
  onCreate,
}: AddApplicationModalProps) {
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [platform, setPlatform] = useState<ApplicationPlatform>('MANUAL');
  const [status, setStatus] = useState<ApplicationStatus>('APPLIED');
  const [appliedAt, setAppliedAt] = useState('');

  React.useEffect(() => {
    if (isOpen && !appliedAt) {
      setAppliedAt(new Date().toISOString().slice(0, 10));
    }
  }, [isOpen, appliedAt]);
  const [location, setLocation] = useState('');
  const [compensation, setCompensation] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) {
      setError('Company name and role title are required.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await onCreate({
        company,
        role,
        platform,
        status,
        appliedAt: new Date(appliedAt).toISOString(),
        location,
        compensation,
        contactEmail,
        notes,
      });
      setCompany('');
      setRole('');
      setLocation('');
      setCompensation('');
      setContactEmail('');
      setNotes('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-app-title"
        className="w-full max-w-lg rounded-lg border border-gray-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5">
          <h2
            id="add-app-title"
            className="text-sm font-semibold tracking-[-0.02em] text-[#0A0A0A]"
          >
            Log Manual Application
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-gray-400 hover:bg-[#F4F4F5] hover:text-[#0A0A0A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
                Company *
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Stripe"
                className="h-8 w-full rounded-md border border-gray-200 px-2.5 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
                Role *
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Frontend Engineer"
                className="h-8 w-full rounded-md border border-gray-200 px-2.5 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
                Platform
              </label>
              <select
                value={platform}
                onChange={(e) =>
                  setPlatform(e.target.value as ApplicationPlatform)
                }
                className="h-8 w-full rounded-md border border-gray-200 bg-white px-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              >
                {Object.entries(PLATFORM_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
                Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as ApplicationStatus)
                }
                className="h-8 w-full rounded-md border border-gray-200 bg-white px-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              >
                {Object.entries(STATUS_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
                Applied Date
              </label>
              <input
                type="date"
                value={appliedAt}
                onChange={(e) => setAppliedAt(e.target.value)}
                className="h-8 w-full rounded-md border border-gray-200 px-2 font-mono text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Remote"
                className="h-8 w-full rounded-md border border-gray-200 px-2.5 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
                Compensation
              </label>
              <input
                type="text"
                value={compensation}
                onChange={(e) => setCompensation(e.target.value)}
                placeholder="e.g. $160k – $190k"
                className="h-8 w-full rounded-md border border-gray-200 px-2.5 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
              Contact Email
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="recruiter@company.com"
              className="h-8 w-full rounded-md border border-gray-200 px-2.5 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#0A0A0A]">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Referral source, link, or key details…"
              className="w-full rounded-md border border-gray-200 p-2.5 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-gray-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-md border border-gray-200 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-[#F4F4F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-8 rounded-md bg-[#0A0A0A] px-3.5 text-xs font-medium text-white hover:bg-[#262626] disabled:opacity-60"
            >
              {isSubmitting ? 'Saving…' : 'Add Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
