import os from 'os';

const VIRTUAL_INTERFACE_PATTERNS = [
  /vethernet/i,
  /wsl/i,
  /hyper-v/i,
  /virtualbox/i,
  /vbox/i,
  /vmware/i,
  /docker/i,
  /loopback/i,
  /tunnel/i,
  /tailscale/i,
];

/**
 * Detects the computer's real Wi-Fi / LAN IPv4 address (e.g., 192.168.x.x) while
 * skipping VirtualBox (192.168.56.x / 0a:00:27:*), WSL, Hyper-V, and Docker virtual adapters
 * so phones on the same Wi-Fi network can open QR links directly.
 */
export const getPreferredLanIp = (): string | null => {
  const interfaces = os.networkInterfaces();
  const candidates: { address: string; score: number }[] = [];

  for (const [name, records] of Object.entries(interfaces)) {
    if (!records) continue;
    const isVirtualName = VIRTUAL_INTERFACE_PATTERNS.some((rx) => rx.test(name));

    for (const net of records) {
      if (net.family !== 'IPv4' || net.internal) continue;
      // Skip VirtualBox Host-Only default subnet & MAC OUI (0a:00:27) and Hyper-V MAC OUI (00:15:5d)
      const mac = (net.mac || '').toLowerCase();
      if (
        net.address.startsWith('169.254.') ||
        net.address.startsWith('192.168.56.') ||
        mac.startsWith('0a:00:27') ||
        mac.startsWith('00:15:5d') ||
        isVirtualName
      ) {
        continue;
      }

      let score = 10;
      if (/wi-?fi|wlan|wireless/i.test(name)) {
        score += 50;
      } else if (/ethernet|en0|eth0/i.test(name)) {
        score += 30;
      }

      if (net.address.startsWith('192.168.') || net.address.startsWith('10.')) {
        score += 20;
      }

      candidates.push({ address: net.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? null;
};

/**
 * Replaces `localhost` or `127.0.0.1` in a frontend base URL with the machine's active
 * Wi-Fi/LAN IPv4 address so mobile phones scanning QR codes can load the guest portal.
 */
export const resolveMobileAccessibleBaseUrl = (configuredFrontendUrl: string): string => {
  const primaryUrl = configuredFrontendUrl.split(',')[0].trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(primaryUrl);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      const lanIp = getPreferredLanIp();
      if (lanIp) {
        parsed.hostname = lanIp;
        return parsed.toString().replace(/\/+$/, '');
      }
    }
    return primaryUrl;
  } catch {
    return primaryUrl;
  }
};
