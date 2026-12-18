export type GuestUiLang = 'en' | 'hi';

export const GUEST_UI_LANG_STORAGE_KEY = 'hsi_guest_ui_lang';

export const loadSavedGuestUiLang = (): GuestUiLang => {
  if (typeof window === 'undefined') return 'en';
  return window.localStorage.getItem(GUEST_UI_LANG_STORAGE_KEY) === 'hi' ? 'hi' : 'en';
};

export const saveGuestUiLang = (lang: GuestUiLang): void => {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(GUEST_UI_LANG_STORAGE_KEY, lang);
  }
};

export interface GuestUiStrings {
  loadingConcierge: string;
  roomLabel: (room: string) => string;
  keycardBadge: string;
  loginPromptRoomKnown: (room: string) => string;
  loginPromptRoomUnknown: string;
  roomNumberLabel: string;
  lastNameLabel: string;
  lastNamePlaceholder: string;
  belongingsReminderTitle: string;
  belongingsReminderBody: string;
  enterPortal: string;
  signingIn: string;
  guestMenuTitle: string;
  navChat: string;
  navMenu: string;
  navTimings: string;
  navAbout: string;
  online: string;
  reconnecting: string;
  connecting: string;
  activeStayLine: (room: string) => string;
  signOut: string;
  myRequests: string;
  requestsTitle: (room: string) => string;
  noRequestsYet: string;
  stepSent: string;
  stepInProgress: string;
  stepCompleted: string;
  etaBadge: (mins: number) => string;
  welcomeRoomTitle: (room: string, firstName: string) => string;
  welcomeRoomBody: string;
  browseMenuBtn: string;
  conciergeReplying: string;
  confirmOrderTitle: string;
  yesPlaceOrder: string;
  cancelBtn: string;
  chatPlaceholder: string;
  sendBtn: string;
  sendKeptDraftNote: string;
  welcomeToPrefix: string;
  welcomeSubtitle: string;
  welcomeGuestLine: (firstName: string, lastName: string) => string;
  tapToContinue: string;
  menuTag: string;
  menuHeading: string;
  menuSubheading: string;
  menuOrderBtn: string;
  menuLoading: string;
  menuEmptyTitle: string;
  menuEmptyBody: string;
  openChatBtn: string;
  pageLabel: (idx: number) => string;
  zoomBtn: string;
  readyToOrder: string;
  goToChatBtn: string;
  closeBtn: string;
  timingsTag: string;
  timingsHeading: string;
  timingsSubheading: string;
  timingsLoading: string;
  timingsEmptyTitle: string;
  timingsEmptyBody: string;
  colActivity: string;
  colFrom: string;
  colTo: string;
  colDetails: string;
  aboutTag: string;
  aboutSubheading: string;
  aboutLoading: string;
  aboutWelcomePrefix: (hotelName: string) => string;
  aboutPlaceholder: string;
  wifiTitle: string;
  copyPassword: string;
  copiedPassword: string;
  wifiNetwork: string;
  wifiPassword: string;
  propertyFrontDesk: string;
}

const EN_STRINGS: GuestUiStrings = {
  loadingConcierge: 'Loading Hotel Concierge...',
  roomLabel: (room) => `Room ${room}`,
  keycardBadge: '24/7 Digital Room Keycard',
  loginPromptRoomKnown: (room) =>
    `You are signing into Room ${room}. Enter your Last Name to browse our Menu, Timings, Wi-Fi details, and chat with the AI Concierge.`,
  loginPromptRoomUnknown:
    'Enter your Room Number and Last Name to browse our Menu, Hotel Timings, Wi-Fi details, and chat with the AI Concierge.',
  roomNumberLabel: 'Room Number',
  lastNameLabel: 'Last Name',
  lastNamePlaceholder: 'e.g. Winston',
  belongingsReminderTitle: 'Friendly Reminder:',
  belongingsReminderBody:
    'Please keep your personal belongings and valuables secure in your room safe or with you at all times, and avoid sharing card or ID details in chat.',
  enterPortal: 'Enter Guest Portal',
  signingIn: 'Signing In...',
  guestMenuTitle: 'Guest Menu',
  navChat: 'Request (Chat)',
  navMenu: 'Menu',
  navTimings: 'Timings',
  navAbout: 'About the Hotel',
  online: 'Online',
  reconnecting: 'Reconnecting...',
  connecting: 'Connecting...',
  activeStayLine: (room) => `Active Room ${room} Stay`,
  signOut: 'Sign Out',
  myRequests: 'My Requests',
  requestsTitle: (room) => `Room ${room} Active & Past Requests`,
  noRequestsYet: 'No requests placed yet.',
  stepSent: 'Sent',
  stepInProgress: 'In Progress',
  stepCompleted: 'Completed',
  etaBadge: (mins) => `ETA ~${mins} min`,
  welcomeRoomTitle: (room, firstName) => `Welcome to Room ${room}, ${firstName}!`,
  welcomeRoomBody:
    'Browse our Menu, Timings, and About the Hotel in the sidebar—then message here in any language to order food or request room service.',
  browseMenuBtn: 'Browse Dining Menu →',
  conciergeReplying: 'Concierge is replying',
  confirmOrderTitle: 'Confirm placing this menu order?',
  yesPlaceOrder: 'Yes, Place Order',
  cancelBtn: 'Cancel',
  chatPlaceholder: 'Tell the AI what to order or request for your room...',
  sendBtn: 'Send',
  sendKeptDraftNote: 'Your message was kept in the box below so you can tap Send to retry.',
  welcomeToPrefix: 'Welcome to',
  welcomeSubtitle: 'At Your Service • Private Digital Concierge',
  welcomeGuestLine: (firstName, lastName) => `Honored Guest • ${firstName} ${lastName}`.trim(),
  tapToContinue: 'Tap anywhere to continue',
  menuTag: 'In-Room Dining & Restaurant',
  menuHeading: 'Hotel Dining Menu',
  menuSubheading:
    'Browse our menu pages below (tap any image to zoom in). Once you decide what to order, head to Request (Chat) and tell our AI Concierge—it will always seek your permission before placing the order.',
  menuOrderBtn: 'Order on Request (Chat) →',
  menuLoading: 'Loading menu...',
  menuEmptyTitle: 'Menu Images Coming Soon',
  menuEmptyBody:
    'Our dining menu images are currently being updated by the Hotel Administrator. You can still message us anytime in Request (Chat) for assistance!',
  openChatBtn: 'Open Request (Chat) →',
  pageLabel: (idx) => `Page ${idx}`,
  zoomBtn: 'Zoom',
  readyToOrder: 'Ready to order? Tell the AI Concierge your dish choices on the Request page.',
  goToChatBtn: 'Go to Request (Chat) →',
  closeBtn: 'Close',
  timingsTag: 'Hours & Schedules',
  timingsHeading: 'Hotel & Facility Timings',
  timingsSubheading: 'Official daily schedules and facility hours updated by the Hotel Administrator.',
  timingsLoading: 'Loading timings...',
  timingsEmptyTitle: 'Timings Being Updated',
  timingsEmptyBody:
    'Hotel activity timings will appear here once published by the Administrator. You may also ask Reception anytime in Request (Chat).',
  colActivity: 'Activity',
  colFrom: 'From',
  colTo: 'To',
  colDetails: 'Details',
  aboutTag: 'About the Hotel',
  aboutSubheading: 'Property overview and guest essentials managed by the Hotel Administrator.',
  aboutLoading: 'Loading hotel details...',
  aboutWelcomePrefix: (hotelName) => `Welcome to ${hotelName}`,
  aboutPlaceholder:
    'Detailed story, amenities, and highlights about our hotel will be available here soon. Meanwhile, feel free to reach our team anytime via Request (Chat).',
  wifiTitle: 'Complimentary Wi-Fi',
  copyPassword: 'Copy Password',
  copiedPassword: 'Copied!',
  wifiNetwork: 'Network: ',
  wifiPassword: 'Password: ',
  propertyFrontDesk: 'Property & Front Desk',
};

const HI_STRINGS: GuestUiStrings = {
  loadingConcierge: 'होटल कॉन्शियर्ज लोड हो रहा है...',
  roomLabel: (room) => `कमरा ${room}`,
  keycardBadge: '24/7 डिजिटल रूम की-कार्ड',
  loginPromptRoomKnown: (room) =>
    `आप कमरा ${room} में साइन इन कर रहे हैं। मेनू, समय-सारणी, वाई-फाई विवरण देखने और AI कॉन्शियर्ज से चैट करने के लिए अपना अंतिम नाम (Last Name) दर्ज करें।`,
  loginPromptRoomUnknown:
    'मेनू, होटल समय-सारणी, वाई-फाई विवरण देखने और AI कॉन्शियर्ज से चैट करने के लिए अपना कमरा नंबर और अंतिम नाम दर्ज करें।',
  roomNumberLabel: 'कमरा नंबर',
  lastNameLabel: 'अंतिम नाम (Last Name)',
  lastNamePlaceholder: 'जैसे शर्मा / Sharma',
  belongingsReminderTitle: 'सुखद अनुस्मारक:',
  belongingsReminderBody:
    'कृपया अपनी व्यक्तिगत वस्तुएं और कीमती सामान कमरे के सेफ़ में या अपने साथ सुरक्षित रखें, तथा चैट में कार्ड या पहचान-पत्र संबंधी संवेदनशील जानकारी साझा न करें।',
  enterPortal: 'गेस्ट पोर्टल खोलें',
  signingIn: 'साइन इन हो रहा है...',
  guestMenuTitle: 'अतिथि मेनू',
  navChat: 'अनुरोध (चैट)',
  navMenu: 'मेनू',
  navTimings: 'समय-सारणी',
  navAbout: 'होटल के बारे में',
  online: 'ऑनलाइन',
  reconnecting: 'पुनः जुड़ रहा है...',
  connecting: 'जुड़ रहा है...',
  activeStayLine: (room) => `सक्रिय कमरा ${room} प्रवास`,
  signOut: 'साइन आउट',
  myRequests: 'मेरे अनुरोध',
  requestsTitle: (room) => `कमरा ${room} के सक्रिय और पिछले अनुरोध`,
  noRequestsYet: 'अभी तक कोई अनुरोध नहीं किया गया है।',
  stepSent: 'भेजा गया',
  stepInProgress: 'प्रगति में',
  stepCompleted: 'पूर्ण',
  etaBadge: (mins) => `अनुमानित ~${mins} मिनट`,
  welcomeRoomTitle: (room, firstName) => `कमरा ${room} में स्वागत है, ${firstName}!`,
  welcomeRoomBody:
    'साइडबार में मेनू, समय-सारणी और होटल के बारे में देखें—फिर खाना ऑर्डर करने या रूम सर्विस के लिए किसी भी भाषा में संदेश भेजें।',
  browseMenuBtn: 'डाइनिंग मेनू देखें →',
  conciergeReplying: 'कॉन्शियर्ज उत्तर दे रहा है',
  confirmOrderTitle: 'क्या आप यह मेनू ऑर्डर कन्फर्म करना चाहते हैं?',
  yesPlaceOrder: 'हाँ, ऑर्डर करें',
  cancelBtn: 'रद्द करें',
  chatPlaceholder: 'AI को बताएं कि आपको कमरे में क्या ऑर्डर या सेवा चाहिए...',
  sendBtn: 'भेजें',
  sendKeptDraftNote: 'आपका संदेश बॉक्स में सुरक्षित रखा गया है—दोबारा प्रयास करने के लिए भेजें दबाएं।',
  welcomeToPrefix: 'स्वागत है',
  welcomeSubtitle: 'आपकी सेवा में • निजी डिजिटल कॉन्शियर्ज',
  welcomeGuestLine: (firstName, lastName) => `सम्मानित अतिथि • ${firstName} ${lastName}`.trim(),
  tapToContinue: 'आगे बढ़ने के लिए कहीं भी टैप करें',
  menuTag: 'इन-रूम डाइनिंग और रेस्तरां',
  menuHeading: 'होटल डाइनिंग मेनू',
  menuSubheading:
    'नीचे मेनू पृष्ठ देखें (ज़ूम करने के लिए छवि पर टैप करें)। ऑर्डर तय करने के बाद अनुरोध (चैट) में जाकर हमारे AI कॉन्शियर्ज को बताएं—ऑर्डर भेजने से पहले वह हमेशा आपकी अनुमति लेगा।',
  menuOrderBtn: 'चैट पर ऑर्डर करें →',
  menuLoading: 'मेनू लोड हो रहा है...',
  menuEmptyTitle: 'मेनू छवियाँ जल्द आ रही हैं',
  menuEmptyBody:
    'हमारे डाइनिंग मेनू की छवियाँ अपडेट की जा रही हैं। सहायता के लिए आप कभी भी अनुरोध (चैट) में संदेश भेज सकते हैं!',
  openChatBtn: 'अनुरोध (चैट) खोलें →',
  pageLabel: (idx) => `पृष्ठ ${idx}`,
  zoomBtn: 'ज़ूम',
  readyToOrder: 'ऑर्डर करने के लिए तैयार हैं? अनुरोध पृष्ठ पर AI कॉन्शियर्ज को अपनी पसंद बताएं।',
  goToChatBtn: 'अनुरोध (चैट) पर जाएं →',
  closeBtn: 'बंद करें',
  timingsTag: 'समय और कार्यक्रम',
  timingsHeading: 'होटल और सुविधा समय-सारणी',
  timingsSubheading: 'होटल प्रशासक द्वारा अपडेट किए गए दैनिक कार्यक्रम और सुविधा समय।',
  timingsLoading: 'समय-सारणी लोड हो रही है...',
  timingsEmptyTitle: 'समय-सारणी अपडेट की जा रही है',
  timingsEmptyBody:
    'प्रशासक द्वारा प्रकाशित किए जाने पर होटल की समय-सारणी यहाँ दिखाई देगी। आप चैट में भी पूछ सकते हैं।',
  colActivity: 'गतिविधि',
  colFrom: 'से',
  colTo: 'तक',
  colDetails: 'विवरण',
  aboutTag: 'होटल के बारे में',
  aboutSubheading: 'होटल प्रशासक द्वारा प्रबंधित संपत्ति विवरण और अतिथि सुविधाएं।',
  aboutLoading: 'होटल विवरण लोड हो रहा है...',
  aboutWelcomePrefix: (hotelName) => `${hotelName} में आपका स्वागत है`,
  aboutPlaceholder:
    'हमारे होटल की विस्तृत जानकारी और सुविधाएं जल्द ही यहाँ उपलब्ध होंगी। तब तक अनुरोध (चैट) के माध्यम से हमारी टीम से कभी भी संपर्क करें।',
  wifiTitle: 'मुफ़्त वाई-फ़ाई',
  copyPassword: 'पासवर्ड कॉपी करें',
  copiedPassword: 'कॉपी हो गया!',
  wifiNetwork: 'नेटवर्क: ',
  wifiPassword: 'पासवर्ड: ',
  propertyFrontDesk: 'संपत्ति और फ्रंट डेस्क',
};

export const getGuestUiStrings = (lang: GuestUiLang): GuestUiStrings =>
  lang === 'hi' ? HI_STRINGS : EN_STRINGS;

const QUICK_CHIP_HI_MAP: Record<string, string> = {
  towels: 'अतिरिक्त तौलिए',
  cleaning: 'कमरा सफाई',
  housekeeping: 'हाउसकीपिंग',
  maintenance: 'मेंटेनेंस सहायता',
  reception: 'रिसेप्शन से पूछें',
  wifi: 'वाई-फ़ाई विवरण',
  menu: 'मेनू पूछें',
};

export const translateQuickChipLabel = (label: string, id: string, lang: GuestUiLang): string => {
  if (lang === 'en') return label;
  const lowerId = id.toLowerCase();
  const lowerLabel = label.toLowerCase();
  for (const [key, hiText] of Object.entries(QUICK_CHIP_HI_MAP)) {
    if (lowerId.includes(key) || lowerLabel.includes(key)) {
      return hiText;
    }
  }
  return label;
};

export const formatRelativeTime = (isoDate: string, lang: GuestUiLang): string => {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return lang === 'hi' ? 'अभी' : 'Just now';
  if (mins < 60) return lang === 'hi' ? `${mins} मिनट पहले` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'hi' ? `${hrs} घंटे पहले` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return lang === 'hi' ? `${days} दिन पहले` : `${days}d ago`;
};
