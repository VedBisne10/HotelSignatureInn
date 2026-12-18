import React from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';

interface TermsAndPrivacyModalProps {
  initialSection?: 'terms' | 'privacy';
  onAccept: () => void;
  onClose: () => void;
}

export const TermsAndPrivacyModal: React.FC<TermsAndPrivacyModalProps> = ({
  initialSection = 'terms',
  onAccept,
  onClose,
}) => {
  const [activeTab, setActiveTab] = React.useState<'terms' | 'privacy'>(initialSection);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-privacy-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#F9F6F0] border-2 border-[#C89B3C] rounded-3xl max-w-2xl w-full max-h-[86vh] flex flex-col shadow-2xl animate-pop-in-3d overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 bg-white border-b border-[#E2DACB]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
              {activeTab === 'privacy' ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </div>
            <div>
              <h2
                id="terms-privacy-modal-title"
                className="font-serif text-lg font-bold text-[#111111]"
              >
                Hotel Signature Inn — Policies
              </h2>
              <p className="text-[11px] text-neutral-600">
                Staff Portal Terms &amp; Conditions and Data &amp; Privacy Policy
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-outline !p-1.5"
            aria-label="Close policies modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-6 px-6 pt-3 pb-1 bg-[#F9F6F0] border-b border-[#E2DACB]">
          <button
            type="button"
            onClick={() => setActiveTab('terms')}
            className={activeTab === 'terms' ? 'btn-text-tab-active !text-xs' : 'btn-text-tab !text-xs'}
          >
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={activeTab === 'privacy' ? 'btn-text-tab-active !text-xs' : 'btn-text-tab !text-xs'}
          >
            Data &amp; Privacy Policy
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 text-xs sm:text-[13px] text-neutral-700 leading-relaxed">
          {activeTab === 'terms' ? (
            <>
              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  1. Authorized Staff Access &amp; Accountability
                </h3>
                <p>
                  This Staff &amp; Operations Portal is restricted strictly to authorized personnel of{' '}
                  <strong>Hotel Signature Inn</strong>. You must keep your login credentials, passwords,
                  and registration invite codes confidential. Sharing accounts, impersonating another staff
                  member, or permitting unauthorized individuals to use your session is prohibited.
                </p>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  2. Proper Handling of Guest &amp; Room Information
                </h3>
                <p>
                  Staff may access guest names, room occupancy statuses, service requests, and chat
                  transcripts solely to perform assigned hospitality duties. Copying, photographing,
                  exporting, or sharing guest details outside authorized hotel operations is strictly
                  prohibited.
                </p>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  3. Department Routing, Check-Ins &amp; Check-Outs
                </h3>
                <p>
                  Reception and Admin personnel are responsible for verifying guest room numbers and
                  last names accurately at check-in, updating room maintenance/transfer statuses, and
                  performing timely check-outs so room QR portals deactivate promptly when a stay ends.
                </p>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  4. Sensitive Data Restrictions
                </h3>
                <p>
                  Do not enter payment card numbers, banking PINs, government identification numbers,
                  or medical/confidential records into request summaries, notes, or chat fields.
                </p>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  5. Account Deactivation &amp; Policy Updates
                </h3>
                <p>
                  Hotel Administrators may suspend or deactivate any staff account immediately upon
                  policy violation or end of employment. Continued portal use constitutes acceptance of
                  any updated operational and security policies.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  A. Data We Collect &amp; Why
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Staff Accounts:</strong> Full name, email address, one-way hashed password,
                    assigned role/department, optional phone number, last login timestamp, and optional
                    alert preferences (Web Push subscription or Telegram Chat ID) strictly for
                    authentication, task routing, and live notifications.
                  </li>
                  <li>
                    <strong>Guest Stays:</strong> Room number, guest first &amp; last names, check-in
                    and check-out dates, chat messages, service requests, and detected language strictly
                    to verify room access and deliver requested hotel services.
                  </li>
                </ul>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  B. Password, Session &amp; Token Security
                </h3>
                <p>
                  Staff passwords are encrypted using one-way hashing and are never stored or displayed
                  in plain text. Signed, time-limited session tokens (<code>JWT</code>) are stored in
                  your browser&apos;s <code>localStorage</code> and validated against active server records
                  on every request. Signing out clears your local session immediately.
                </p>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  C. Row-Level Data Isolation (Need-to-Know Access)
                </h3>
                <p>
                  The database enforces role-scoped isolation: <strong>Department Staff</strong> only
                  access service requests assigned to their own department and their own employee profile;
                  <strong> Reception &amp; Admin</strong> manage room stays and support transcripts; and
                  <strong> Guests</strong> can only view their own active room session.
                </p>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  D. AI Concierge &amp; Notification Processing
                </h3>
                <p>
                  Guest chat messages are processed by the hotel&apos;s automated AI Concierge to answer
                  hospitality questions and generate structured department requests (with explicit guest
                  confirmation required before dining orders). Approved request summaries (Room No., Guest
                  Name, and task summary) may be transmitted via Socket.IO, browser Web Push, or the
                  hotel&apos;s configured Telegram department alert channels.
                </p>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  E. Access Revocation &amp; Automatic Retention Limits
                </h3>
                <p>
                  Upon guest check-out, the room&apos;s permanent QR portal immediately returns to
                  inactive standby and active guest tokens are revoked so future guests cannot view prior
                  stays. Checked-out guest chat transcripts are scheduled for automatic deletion after{' '}
                  <strong>30 days</strong>, and completed/cancelled service requests are scheduled for
                  automatic deletion after <strong>60 days</strong>.
                </p>
              </section>

              <section className="space-y-1">
                <h3 className="font-serif text-sm font-bold text-[#111111]">
                  F. Inquiries &amp; Data Removal Requests
                </h3>
                <p>
                  Questions regarding data privacy, staff account updates, or early record removal can be
                  directed to the <strong>Hotel Administrator</strong> or <strong>Reception Desk</strong>.
                </p>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-[#E2DACB] flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-outline !py-2 !px-4 !text-xs">
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onAccept();
              onClose();
            }}
            className="btn-gold !py-2 !px-5 !text-xs"
          >
            I Agree &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
};
