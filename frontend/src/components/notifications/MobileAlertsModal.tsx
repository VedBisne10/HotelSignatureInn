import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Send, Smartphone, X } from 'lucide-react';
import { extractErrorMessage, staffApi } from '../../services/api';
import { ApiSuccessResponse } from '../../types';
import {
  getCurrentPushSubscription,
  isBrowserPushSupported,
  StaffNotificationConfigResponse,
  subscribeDeviceToStaffPush,
  unsubscribeDeviceFromStaffPush,
} from '../../utils/pushNotifications';

interface MobileAlertsModalProps {
  onClose: () => void;
}

export const MobileAlertsModal: React.FC<MobileAlertsModalProps> = ({ onClose }) => {
  const [config, setConfig] = useState<StaffNotificationConfigResponse | null>(null);
  const [pushSubscribedOnDevice, setPushSubscribedOnDevice] = useState(false);
  const [myTelegramChatId, setMyTelegramChatId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const pushSupported = isBrowserPushSupported();

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, existingSub] = await Promise.all([
        staffApi.get<ApiSuccessResponse<StaffNotificationConfigResponse>>(
          '/notifications/config'
        ),
        getCurrentPushSubscription().catch(() => null),
      ]);
      setConfig(cfgRes.data.data);
      setMyTelegramChatId(cfgRes.data.data.myTelegramChatId || '');
      setPushSubscribedOnDevice(Boolean(existingSub));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load mobile alert settings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleTogglePush = async () => {
    if (!config?.vapidPublicKey) return;
    setBusyAction('push');
    setError(null);
    try {
      if (pushSubscribedOnDevice) {
        await unsubscribeDeviceFromStaffPush();
        setPushSubscribedOnDevice(false);
        flashSuccess('Phone push notifications disabled on this device.');
      } else {
        await subscribeDeviceToStaffPush(config.vapidPublicKey);
        setPushSubscribedOnDevice(true);
        flashSuccess('Phone lock-screen push notifications enabled on this device!');
      }
      await loadConfig();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update phone push notifications'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendTestPush = async () => {
    setBusyAction('test_push');
    setError(null);
    try {
      await staffApi.post('/notifications/push/test');
      flashSuccess('Test push notification sent to your subscribed device(s)!');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to send test push notification'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveMyTelegram = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('save_tg');
    setError(null);
    try {
      await staffApi.put('/notifications/telegram/me', {
        telegramChatId: myTelegramChatId.trim(),
      });
      flashSuccess('Your personal Telegram Chat ID has been saved.');
      await loadConfig();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save Telegram Chat ID'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleTestTelegram = async () => {
    setBusyAction('test_tg');
    setError(null);
    try {
      await staffApi.post('/notifications/telegram/test', {
        chatId: myTelegramChatId.trim() || undefined,
      });
      flashSuccess('Test Telegram alert sent! Check your phone.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to send test Telegram alert'));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-2 border-[#C89B3C] rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-pop-in-3d my-8"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2DACB] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-[#111111]">
                Mobile Phone Notifications
              </h3>
              <p className="text-xs text-neutral-600">
                Receive alerts on your phone even when the browser isn’t open.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn-outline !p-1">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-3.5 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {successMsg}
          </div>
        )}

        {loading ? (
          <p className="text-xs text-neutral-600 py-6 text-center">Loading notification settings...</p>
        ) : (
          <div className="space-y-4">
            {/* 1. Native PWA Web Push */}
            <div className="rounded-2xl border border-[#DFC484] bg-[#FBF5E6]/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-[#9A7018]" />
                  <span className="text-sm font-bold text-[#111111]">
                    1. Phone Lock-Screen Push (PWA)
                  </span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    pushSubscribedOnDevice
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-white text-neutral-700 border border-[#E2DACB]'
                  }`}
                >
                  {pushSubscribedOnDevice ? 'Active on This Device' : 'Not Enabled'}
                </span>
              </div>

              {!pushSupported ? (
                <p className="text-xs text-neutral-700 leading-relaxed">
                  Native browser Web Push requires <strong>HTTPS</strong> (currently opened over an
                  unencrypted local IP). Use <strong>Telegram Alerts</strong> below while testing on
                  Wi-Fi—once hosted on HTTPS, tap here to enable native lock-screen push.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    Tap below to receive native lock-screen push alerts on this phone/browser when
                    new requests arrive ({config?.myPushDeviceCount ?? 0} linked device(s)).
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleTogglePush()}
                      className={pushSubscribedOnDevice ? 'btn-danger !text-xs' : 'btn-gold !py-2 !px-4 !text-xs'}
                    >
                      {busyAction === 'push'
                        ? 'Updating...'
                        : pushSubscribedOnDevice
                        ? 'Disable Push on This Device'
                        : 'Enable Phone Push Alerts'}
                    </button>

                    {pushSubscribedOnDevice && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleSendTestPush()}
                        className="btn-outline !text-xs !text-[#9A7018]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send Test Push
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 2. Telegram Alerts (Works Over Local Wi-Fi HTTP & Mobile Data) */}
            <form
              onSubmit={(e) => void handleSaveMyTelegram(e)}
              className="rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#111111]">
                  2. Telegram Mobile Alerts (Works Anywhere)
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    config?.telegramBotConfigured
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {config?.telegramBotConfigured ? 'Bot Connected' : 'Setup Needed in Admin'}
                </span>
              </div>

              <p className="text-xs text-neutral-600 leading-relaxed">
                Send <code>/start</code> to the hotel’s Telegram bot, then enter your personal Chat
                ID below (or ask Admin to assign a department Telegram group in{' '}
                <strong>Departments, Staff & Rooms</strong>).
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={myTelegramChatId}
                  onChange={(e) => setMyTelegramChatId(e.target.value)}
                  placeholder="Telegram Chat ID (e.g. 582910442)"
                  className="input-field !bg-white flex-1 min-w-[180px]"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="btn-black !py-2.5 !px-4 !text-xs"
                >
                  {busyAction === 'save_tg' ? 'Saving...' : 'Save ID'}
                </button>
              </div>

              {config?.telegramBotConfigured && myTelegramChatId.trim() && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleTestTelegram()}
                  className="btn-outline !text-xs !text-[#9A7018]"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send Test Telegram Alert
                </button>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
