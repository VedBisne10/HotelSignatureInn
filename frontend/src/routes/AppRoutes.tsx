import React, { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { Building2, CheckCircle2, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';
import { publicApi } from '../services/api';
import { ApiSuccessResponse, HealthDiagnostics } from '../types';

const SystemLandingPage: React.FC = () => {
  const [health, setHealth] = useState<HealthDiagnostics | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    publicApi
      .get<ApiSuccessResponse<HealthDiagnostics>>('/health')
      .then((res) => setHealth(res.data.data))
      .catch(() => setHealthError(true));
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-6 md:p-12">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between border-b border-slate-800 pb-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Hotel Signature Inn</h1>
            <p className="text-xs text-slate-400">QR-Based AI Concierge & Operations Platform</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Phase 1 Foundation Ready
        </span>
      </header>

      <main className="max-w-5xl w-full mx-auto my-12 grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <MessageSquare className="h-6 w-6 text-amber-400 mb-3" />
          <h2 className="font-semibold text-base mb-1">Guest QR Concierge</h2>
          <p className="text-sm text-slate-400 mb-4">
            Multi-language AI chat authenticated via unique guest QR code, Room Number, and Last Name.
          </p>
          <Link
            to="/chat/demo-qr-token"
            className="text-xs font-medium text-amber-400 hover:text-amber-300"
          >
            Preview Guest Route →
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <Sparkles className="h-6 w-6 text-sky-400 mb-3" />
          <h2 className="font-semibold text-base mb-1">Department Dashboards</h2>
          <p className="text-sm text-slate-400 mb-4">
            Real-time Socket.IO queues for Housekeeping, Restaurant, Maintenance, Concierge, and Reception.
          </p>
          <Link
            to="/department"
            className="text-xs font-medium text-sky-400 hover:text-sky-300"
          >
            Preview Department Route →
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <ShieldCheck className="h-6 w-6 text-emerald-400 mb-3" />
          <h2 className="font-semibold text-base mb-1">Admin & Reception Portal</h2>
          <p className="text-sm text-slate-400 mb-4">
            Check-in/out QR generation, Hotel Knowledge Base & Menu editor, staff RBAC, and live ticket override.
          </p>
          <Link
            to="/admin"
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            Preview Admin Route →
          </Link>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto border-t border-slate-800 pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <div>
          API Status:{' '}
          {health ? (
            <span className="text-emerald-400">
              Online (DB: {health.database}, AI Model: {health.aiModel})
            </span>
          ) : healthError ? (
            <span className="text-amber-400">Backend offline (run `npm run dev` in backend/)</span>
          ) : (
            <span>Checking...</span>
          )}
        </div>
        <div>Stack: React + TypeScript • Express • MongoDB Atlas • Socket.IO • OpenAI</div>
      </footer>
    </div>
  );
};

const PlaceholderPortal: React.FC<{ title: string; phaseNote: string }> = ({ title, phaseNote }) => (
  <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
    <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
      <h1 className="text-xl font-semibold mb-2">{title}</h1>
      <p className="text-sm text-slate-400 mb-6">{phaseNote}</p>
      <Link
        to="/"
        className="inline-flex items-center justify-center rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-amber-400 transition"
      >
        Back to Overview
      </Link>
    </div>
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<SystemLandingPage />} />
      <Route
        path="/chat/:qrToken"
        element={
          <PlaceholderPortal
            title="Guest QR Concierge Portal"
            phaseNote="Room Number + Last Name verification and live multi-language AI chat UI will be built in Phase 5."
          />
        }
      />
      <Route
        path="/login"
        element={
          <PlaceholderPortal
            title="Staff Login"
            phaseNote="JWT + RBAC authentication UI for Admin, Reception, and Department Staff will be built in Phase 5."
          />
        }
      />
      <Route
        path="/department"
        element={
          <PlaceholderPortal
            title="Department Live Queue Dashboard"
            phaseNote="Real-time department request routing queue with audio chime alerts will be built in Phase 5."
          />
        }
      />
      <Route
        path="/reception"
        element={
          <PlaceholderPortal
            title="Reception Check-In & Monitor"
            phaseNote="Guest check-in/out QR generator and fallback request queue will be built in Phase 5."
          />
        }
      />
      <Route
        path="/admin"
        element={
          <PlaceholderPortal
            title="Admin Control Center"
            phaseNote="Hotel Knowledge Base, Restaurant Menu, Staff RBAC, and all-department monitor will be built in Phase 5."
          />
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
