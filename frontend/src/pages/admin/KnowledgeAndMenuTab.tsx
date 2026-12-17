import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  ImagePlus,
  Info,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ApiSuccessResponse,
  HotelProfile,
  HotelTimingRecord,
  KnowledgeItem,
  MenuImageRecord,
} from '../../types';
import { formatDisplayTime, toTimeInputValue } from '../../utils/timeFormat';

type ContentSubTab = 'menu_images' | 'timings' | 'about';

interface StagedMenuFile {
  name: string;
  dataUrl: string;
}

/**
 * Always compresses uploaded menu images via `<canvas>` to crisp WebP (`<= 1400px`)
 * before uploading so MongoDB Atlas 512 MB storage stays ultra-lean while keeping menu text sharp.
 */
const prepareMenuImageDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(new Error(`"${file.name}" is not a JPG, PNG, or WEBP image.`));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error(`Could not decode image "${file.name}".`));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const webpDataUrl = canvas.toDataURL('image/webp', 0.76);
        const encoded = webpDataUrl.startsWith('data:image/webp')
          ? webpDataUrl
          : canvas.toDataURL('image/jpeg', 0.78);
        resolve(encoded.length < rawDataUrl.length ? encoded : rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
};

export const KnowledgeAndMenuTab: React.FC = () => {
  const [subTab, setSubTab] = useState<ContentSubTab>('menu_images');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // 1. Menu Images state
  const [menuImages, setMenuImages] = useState<MenuImageRecord[]>([]);
  const [menuTitle, setMenuTitle] = useState('');
  const [stagedFiles, setStagedFiles] = useState<StagedMenuFile[]>([]);
  const [uploadingMenu, setUploadingMenu] = useState(false);
  const [previewModalImage, setPreviewModalImage] = useState<MenuImageRecord | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Optional AI dish reference state (collapsed by default)
  const [showAiDishRef, setShowAiDishRef] = useState(false);
  const [dishItems, setDishItems] = useState<KnowledgeItem[]>([]);
  const [dishTitle, setDishTitle] = useState('');
  const [dishPrice, setDishPrice] = useState('');
  const [dishNotes, setDishNotes] = useState('');
  const [savingDish, setSavingDish] = useState(false);

  // 2. Structured Hotel Timings state
  const [timings, setTimings] = useState<HotelTimingRecord[]>([]);
  const [editingTimingId, setEditingTimingId] = useState<string | null>(null);
  const [activity, setActivity] = useState('');
  const [fromTime, setFromTime] = useState('07:00');
  const [toTime, setToTime] = useState('10:30');
  const [timingDetails, setTimingDetails] = useState('');
  const [savingTiming, setSavingTiming] = useState(false);

  // 3. About Hotel Profile state
  const [hotelName, setHotelName] = useState('');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [aboutDescription, setAboutDescription] = useState('');
  const [savingAbout, setSavingAbout] = useState(false);

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const loadAllContent = useCallback(async () => {
    try {
      const [menuRes, timingsRes, hotelRes, kbRes] = await Promise.all([
        staffApi.get<ApiSuccessResponse<MenuImageRecord[]>>('/hotels/menu-images'),
        staffApi.get<ApiSuccessResponse<HotelTimingRecord[]>>('/hotels/timings'),
        staffApi.get<ApiSuccessResponse<HotelProfile>>('/hotels/profile'),
        staffApi.get<ApiSuccessResponse<KnowledgeItem[]>>(
          '/knowledge-base?category=restaurant_menu&includeInactive=true'
        ),
      ]);

      setMenuImages(menuRes.data.data);
      setTimings(timingsRes.data.data);
      setDishItems(kbRes.data.data);

      const profile = hotelRes.data.data;
      if (profile) {
        setHotelName(profile.name || '');
        setWifiSsid(profile.wifiSsid || '');
        setWifiPassword(profile.wifiPassword || '');
        setPhone(profile.phone || '');
        setEmail(profile.email || '');
        setAddress(profile.address || '');
        setAboutDescription(profile.aboutDescription || '');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load guest portal content'));
    }
  }, []);

  useEffect(() => {
    void loadAllContent();
  }, [loadAllContent]);

  // ---------------- Menu Images Handlers ----------------

  const handleFileSelection = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setError(null);
    try {
      const prepared: StagedMenuFile[] = [];
      for (const file of Array.from(fileList)) {
        const dataUrl = await prepareMenuImageDataUrl(file);
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        prepared.push({ name: cleanName, dataUrl });
      }
      setStagedFiles((prev) => [...prev, ...prepared]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process selected image.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleUploadMenuImages = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stagedFiles.length === 0) {
      setError('Please select at least one menu image to upload.');
      return;
    }

    setUploadingMenu(true);
    setError(null);
    try {
      for (let idx = 0; idx < stagedFiles.length; idx += 1) {
        const file = stagedFiles[idx];
        const customTitle = menuTitle.trim()
          ? stagedFiles.length > 1
            ? `${menuTitle.trim()} (Page ${idx + 1})`
            : menuTitle.trim()
          : file.name || `Menu Page ${menuImages.length + idx + 1}`;

        await staffApi.post('/hotels/menu-images', {
          title: customTitle,
          imageDataUrl: file.dataUrl,
        });
      }

      setStagedFiles([]);
      setMenuTitle('');
      await loadAllContent();
      flashSuccess('Menu image(s) uploaded and now live on the Guest Menu page!');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to upload menu image'));
    } finally {
      setUploadingMenu(false);
    }
  };

  const handleDeleteMenuImage = async (imageId: string) => {
    if (!window.confirm('Remove this menu image from the Guest Menu page?')) return;
    setError(null);
    try {
      await staffApi.delete(`/hotels/menu-images/${imageId}`);
      await loadAllContent();
      flashSuccess('Menu image removed.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete menu image'));
    }
  };

  // Optional AI dish reference handlers
  const handleCreateDishRef = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDish(true);
    setError(null);
    try {
      await staffApi.post('/knowledge-base', {
        category: 'restaurant_menu',
        title: dishTitle.trim(),
        content: dishNotes.trim() || dishTitle.trim(),
        price: dishPrice !== '' ? Number(dishPrice) : undefined,
        currency: 'USD',
        isAvailable: true,
      });
      setDishTitle('');
      setDishPrice('');
      setDishNotes('');
      await loadAllContent();
      flashSuccess('AI dish reference saved.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save dish reference'));
    } finally {
      setSavingDish(false);
    }
  };

  const handleToggleDishAvailability = async (item: KnowledgeItem) => {
    try {
      await staffApi.patch(`/knowledge-base/${item._id}`, {
        isAvailable: !item.isAvailable,
      });
      await loadAllContent();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update dish availability'));
    }
  };

  const handleDeleteDishRef = async (id: string) => {
    try {
      await staffApi.delete(`/knowledge-base/${id}`);
      await loadAllContent();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete dish reference'));
    }
  };

  // ---------------- Structured Timings Handlers ----------------

  const resetTimingForm = () => {
    setEditingTimingId(null);
    setActivity('');
    setFromTime('07:00');
    setToTime('10:30');
    setTimingDetails('');
  };

  const handleEditTimingClick = (item: HotelTimingRecord) => {
    setEditingTimingId(item._id);
    setActivity(item.activity);
    setFromTime(toTimeInputValue(item.fromTime) || item.fromTime);
    setToTime(toTimeInputValue(item.toTime) || item.toTime);
    setTimingDetails(item.details || '');
  };

  const handleSaveTiming = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTiming(true);
    setError(null);

    const payload = {
      activity: activity.trim(),
      fromTime: formatDisplayTime(fromTime),
      toTime: formatDisplayTime(toTime),
      details: timingDetails.trim(),
    };

    try {
      if (editingTimingId) {
        await staffApi.patch(`/hotels/timings/${editingTimingId}`, payload);
        flashSuccess('Timing updated on Guest Timings page!');
      } else {
        await staffApi.post('/hotels/timings', payload);
        flashSuccess('Timing added to Guest Timings page!');
      }
      resetTimingForm();
      await loadAllContent();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save timing'));
    } finally {
      setSavingTiming(false);
    }
  };

  const handleDeleteTiming = async (timingId: string) => {
    if (!window.confirm('Delete this timing row from the Guest Timings page?')) return;
    setError(null);
    try {
      await staffApi.delete(`/hotels/timings/${timingId}`);
      if (editingTimingId === timingId) {
        resetTimingForm();
      }
      await loadAllContent();
      flashSuccess('Timing deleted.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete timing'));
    }
  };

  // ---------------- About the Hotel Handlers ----------------

  const handleSaveAboutProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAbout(true);
    setError(null);
    try {
      await staffApi.patch('/hotels/profile', {
        name: hotelName.trim() || 'Hotel Signature Inn',
        wifiSsid: wifiSsid.trim(),
        wifiPassword: wifiPassword.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        aboutDescription: aboutDescription.trim(),
      });
      await loadAllContent();
      flashSuccess('Hotel details updated!');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update hotel details'));
    } finally {
      setSavingAbout(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigation matching Guest Portal Sidebar */}
      <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-bold text-[#111111]">
            Guest Portal Content Manager
          </h2>
          <p className="text-xs text-neutral-600">
            Everything updated here appears live on checked-in guests’ sidebar tabs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => setSubTab('menu_images')}
            className={subTab === 'menu_images' ? 'btn-text-tab-active !text-xs' : 'btn-text-tab !text-xs'}
          >
            <ImagePlus className={`h-4 w-4 ${subTab === 'menu_images' ? 'text-[#C89B3C]' : 'text-[#9A7018]'}`} />
            Menu Images ({menuImages.length})
          </button>

          <button
            type="button"
            onClick={() => setSubTab('timings')}
            className={subTab === 'timings' ? 'btn-text-tab-active !text-xs' : 'btn-text-tab !text-xs'}
          >
            <Clock className={`h-4 w-4 ${subTab === 'timings' ? 'text-[#C89B3C]' : 'text-[#9A7018]'}`} />
            Hotel Timings ({timings.length})
          </button>

          <button
            type="button"
            onClick={() => setSubTab('about')}
            className={subTab === 'about' ? 'btn-text-tab-active !text-xs' : 'btn-text-tab !text-xs'}
          >
            <Info className={`h-4 w-4 ${subTab === 'about' ? 'text-[#C89B3C]' : 'text-[#9A7018]'}`} />
            About the Hotel
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* ==================== 1. MENU IMAGES TAB ==================== */}
      {subTab === 'menu_images' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Upload Menu Image(s) Form */}
            <form
              onSubmit={(e) => void handleUploadMenuImages(e)}
              className="lg:col-span-5 card-surface p-6 space-y-4 h-fit border-t-4 border-t-[#C89B3C]"
            >
              <div className="flex items-center gap-2 border-b border-[#E2DACB] pb-3">
                <ImagePlus className="h-5 w-5 text-[#C89B3C]" />
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#111111]">
                    Upload Menu Image(s)
                  </h3>
                  <p className="text-xs text-neutral-600">
                    Uploaded menu photos are displayed directly on the Guest’s Menu screen.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Menu Page Title (Optional)
                </label>
                <input
                  type="text"
                  value={menuTitle}
                  onChange={(e) => setMenuTitle(e.target.value)}
                  placeholder="e.g. Dining Menu - Page 1 or Beverages"
                  className="input-field"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1.5">
                  Choose Menu Photograph(s) *
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) => void handleFileSelection(e)}
                  className="hidden"
                  id="admin-menu-image-input"
                />
                <label
                  htmlFor="admin-menu-image-input"
                  className="cursor-pointer rounded-2xl border-2 border-dashed border-[#C89B3C] bg-[#FBF5E6] hover:bg-[#F5EBD0] transition p-6 flex flex-col items-center justify-center text-center gap-2"
                >
                  <div className="h-11 w-11 rounded-xl bg-[#111111] flex items-center justify-center text-[#C89B3C]">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-bold text-[#111111]">
                    Click to select Menu Image(s)
                  </div>
                  <div className="text-[11px] text-neutral-600">
                    Supports JPG, PNG, or WEBP (select one or multiple pages)
                  </div>
                </label>
              </div>

              {stagedFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#111111]">
                    Ready to Upload ({stagedFiles.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {stagedFiles.map((file, index) => (
                      <div
                        key={`${file.name}-${index}`}
                        className="relative rounded-xl border border-[#DFC484] bg-white p-2 space-y-1"
                      >
                        <img
                          src={file.dataUrl}
                          alt={file.name}
                          className="h-28 w-full object-cover rounded-lg border border-[#E2DACB]"
                        />
                        <div className="text-[11px] font-semibold text-[#111111] truncate">
                          {file.name}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setStagedFiles((prev) => prev.filter((_, i) => i !== index))
                          }
                          className="absolute top-3 right-3 rounded-full bg-[#111111] text-white p-1 shadow"
                          aria-label="Remove staged image"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={uploadingMenu || stagedFiles.length === 0}
                className="btn-gold w-full py-3"
              >
                <Upload className="h-4 w-4" />
                {uploadingMenu
                  ? 'Uploading Menu Image(s)...'
                  : `Publish to Guest Menu Page${stagedFiles.length > 0 ? ` (${stagedFiles.length})` : ''}`}
              </button>
            </form>

            {/* Right: Live Uploaded Menu Images Gallery */}
            <div className="lg:col-span-7 card-surface p-6 space-y-4 border-t-4 border-t-[#111111]">
              <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
                <div className="flex items-center gap-2">
                  <Utensils className="h-5 w-5 text-[#C89B3C]" />
                  <h3 className="font-serif text-lg font-bold text-[#111111]">
                    Published Guest Menu Images ({menuImages.length})
                  </h3>
                </div>
              </div>

              {menuImages.length === 0 ? (
                <div className="rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-10 text-center space-y-2">
                  <p className="text-sm font-bold text-[#111111]">
                    No Menu Images Uploaded Yet
                  </p>
                  <p className="text-xs text-neutral-600 max-w-md mx-auto">
                    Upload photos or exported pages of your hotel restaurant menu on the left—guests
                    will immediately see them when they open the Menu tab.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {menuImages.map((img, idx) => (
                    <div
                      key={img._id}
                      className="rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-3 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-[#111111] px-2 py-0.5 text-[10px] font-bold text-[#F5D061]">
                            Page {idx + 1}
                          </span>
                          <span className="text-xs font-bold text-[#111111] truncate flex-1">
                            {img.title}
                          </span>
                        </div>

                        <div
                          onClick={() => setPreviewModalImage(img)}
                          className="cursor-pointer group relative overflow-hidden rounded-xl border border-[#DFC484] bg-white"
                        >
                          <img
                            src={img.imageDataUrl}
                            alt={img.title}
                            className="w-full h-56 object-contain bg-white"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setPreviewModalImage(img)}
                          className="btn-outline !py-1.5 !px-3 !text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Full Size
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMenuImage(img._id)}
                          className="btn-danger !py-1.5 !px-3 !text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Optional Collapsible AI Dish Price / Sold-Out Reference */}
          <div className="card-surface p-5">
            <button
              type="button"
              onClick={() => setShowAiDishRef((v) => !v)}
              className="w-full flex items-center justify-between text-left"
            >
              <div>
                <div className="text-sm font-bold text-[#111111]">
                  Optional: AI Dish Price & Sold-Out Reference ({dishItems.length})
                </div>
                <div className="text-xs text-neutral-600">
                  Add specific dish prices or mark items Sold Out if you want the AI Concierge to
                  quote exact prices or decline unavailable dishes during order confirmation.
                </div>
              </div>
              {showAiDishRef ? (
                <ChevronUp className="h-5 w-5 text-[#9A7018] shrink-0" />
              ) : (
                <ChevronDown className="h-5 w-5 text-[#9A7018] shrink-0" />
              )}
            </button>

            {showAiDishRef && (
              <div className="mt-4 pt-4 border-t border-[#E2DACB] grid gap-5 lg:grid-cols-12">
                <form
                  onSubmit={(e) => void handleCreateDishRef(e)}
                  className="lg:col-span-5 space-y-3"
                >
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Dish Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={dishTitle}
                      onChange={(e) => setDishTitle(e.target.value)}
                      placeholder="e.g. Classic Chicken Soup"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Price (USD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={dishPrice}
                      onChange={(e) => setDishPrice(e.target.value)}
                      placeholder="e.g. 12"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Short Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={dishNotes}
                      onChange={(e) => setDishNotes(e.target.value)}
                      placeholder="e.g. Served with toasted garlic bread"
                      className="input-field"
                    />
                  </div>
                  <button type="submit" disabled={savingDish} className="btn-outline w-full">
                    <Plus className="h-4 w-4" />
                    {savingDish ? 'Saving...' : 'Add AI Dish Reference'}
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-2 max-h-72 overflow-y-auto">
                  {dishItems.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">
                      No individual AI dish references added (optional).
                    </p>
                  ) : (
                    dishItems.map((dish) => (
                      <div
                        key={dish._id}
                        className="rounded-xl border border-[#E2DACB] bg-[#F9F6F0] px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="text-xs">
                          <span className="font-bold text-[#111111]">{dish.title}</span>
                          {typeof dish.price === 'number' && (
                            <span className="ml-2 font-bold text-[#9A7018]">${dish.price}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleDishAvailability(dish)}
                            className={
                              dish.isAvailable
                                ? 'btn-outline !py-1 !px-2.5 !text-xs'
                                : 'btn-danger !py-1 !px-2.5 !text-xs'
                            }
                          >
                            {dish.isAvailable ? 'Available' : 'Sold Out'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDishRef(dish._id)}
                            className="btn-danger !p-1.5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2. HOTEL TIMINGS TAB ==================== */}
      {subTab === 'timings' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Structured Activity / From / To / Details Form */}
          <form
            onSubmit={(e) => void handleSaveTiming(e)}
            className="lg:col-span-5 card-surface p-6 space-y-4 h-fit border-t-4 border-t-[#C89B3C]"
          >
            <div className="flex items-center justify-between border-b border-[#E2DACB] pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#C89B3C]" />
                <h3 className="font-serif text-lg font-bold text-[#111111]">
                  {editingTimingId ? 'Edit Hotel Timing' : 'Add Hotel Timing'}
                </h3>
              </div>
              {editingTimingId && (
                <button
                  type="button"
                  onClick={resetTimingForm}
                  className="btn-outline !py-1 !px-2.5 !text-xs"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Activity *
              </label>
              <input
                type="text"
                required
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                placeholder="e.g. Breakfast Buffet, Swimming Pool, Check-In"
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  From *
                </label>
                <input
                  type="time"
                  required
                  value={fromTime}
                  onChange={(e) => setFromTime(e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  To *
                </label>
                <input
                  type="time"
                  required
                  value={toTime}
                  onChange={(e) => setToTime(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Any Details (Optional)
              </label>
              <textarea
                rows={3}
                value={timingDetails}
                onChange={(e) => setTimingDetails(e.target.value)}
                placeholder="e.g. Ground Floor Dining Hall • Complimentary for in-house guests"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={savingTiming} className="btn-gold w-full py-3">
              <Plus className="h-4 w-4" />
              {savingTiming
                ? 'Saving Timing...'
                : editingTimingId
                ? 'Update Timing'
                : 'Add Timing to Guest Page'}
            </button>
          </form>

          {/* Right: Structured Timings Table */}
          <div className="lg:col-span-7 card-surface p-6 space-y-4 border-t-4 border-t-[#111111]">
            <div className="flex items-center gap-2 border-b border-[#E2DACB] pb-3">
              <Clock className="h-5 w-5 text-[#C89B3C]" />
              <h3 className="font-serif text-lg font-bold text-[#111111]">
                Published Hotel Timings ({timings.length})
              </h3>
            </div>

            {timings.length === 0 ? (
              <div className="rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-10 text-center space-y-1.5">
                <p className="text-sm font-bold text-[#111111]">No Timings Added Yet</p>
                <p className="text-xs text-neutral-600">
                  Add activities such as Check-In, Check-Out, Breakfast, Lunch, Dinner, Pool, or Gym
                  hours on the left.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#E2DACB] text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                      <th className="py-2.5 pr-3">Activity</th>
                      <th className="py-2.5 px-3">From</th>
                      <th className="py-2.5 px-3">To</th>
                      <th className="py-2.5 px-3">Details</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DACB] text-xs">
                    {timings.map((t) => (
                      <tr key={t._id} className="hover:bg-[#F9F6F0]">
                        <td className="py-3 pr-3 font-bold text-[#111111]">{t.activity}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="rounded-md bg-[#FBF5E6] border border-[#DFC484] px-2 py-0.5 font-bold text-[#111111]">
                            {formatDisplayTime(t.fromTime)}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="rounded-md bg-[#111111] px-2 py-0.5 font-bold text-[#F5D061]">
                            {formatDisplayTime(t.toTime)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-neutral-700 max-w-xs">
                          {t.details || <span className="text-neutral-400">—</span>}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleEditTimingClick(t)}
                              className="btn-outline !p-1.5"
                              aria-label="Edit timing"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteTiming(t._id)}
                              className="btn-danger !p-1.5"
                              aria-label="Delete timing"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 3. ABOUT THE HOTEL TAB ==================== */}
      {subTab === 'about' && (
        <form
          onSubmit={(e) => void handleSaveAboutProfile(e)}
          className="card-surface p-6 max-w-3xl space-y-5 border-t-4 border-t-[#C89B3C]"
        >
          <div className="border-b border-[#E2DACB] pb-3 space-y-1">
            <div className="flex items-center gap-2">
              <Info className="h-5 w-5 text-[#C89B3C]" />
              <h3 className="font-serif text-lg font-bold text-[#111111]">
                About the Hotel (Administrator Settings)
              </h3>
            </div>
            <p className="text-xs text-neutral-600">
              Update basic property overview, Wi-Fi, and Front Desk contact details below. The full
              About the Hotel showcase section can be expanded anytime.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Hotel Name
              </label>
              <input
                type="text"
                required
                value={hotelName}
                onChange={(e) => setHotelName(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Front Desk Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +1 (555) 234-5678"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Guest Wi-Fi Network (SSID)
              </label>
              <input
                type="text"
                value={wifiSsid}
                onChange={(e) => setWifiSsid(e.target.value)}
                placeholder="e.g. SignatureInn_Guest_5G"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Guest Wi-Fi Password
              </label>
              <input
                type="text"
                value={wifiPassword}
                onChange={(e) => setWifiPassword(e.target.value)}
                placeholder="e.g. Welcome2026"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. concierge@signatureinn.com"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Hotel Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. 120 Signature Boulevard"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">
              About the Hotel Description (Shown on Guest’s About Page)
            </label>
            <textarea
              rows={4}
              value={aboutDescription}
              onChange={(e) => setAboutDescription(e.target.value)}
              placeholder="Write a brief introduction about the hotel (full About section will be expanded later)..."
              className="input-field"
            />
          </div>

          <button type="submit" disabled={savingAbout} className="btn-gold py-2.5 px-6">
            {savingAbout ? 'Saving...' : 'Save Hotel Details'}
          </button>
        </form>
      )}

      {/* Full-Size Menu Image Preview Lightbox */}
      {previewModalImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewModalImage(null)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[92vh] bg-white rounded-2xl p-4 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2DACB] pb-2">
              <span className="font-serif text-base font-bold text-[#111111]">
                {previewModalImage.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewModalImage(null)}
                className="btn-outline !py-1 !px-2.5 !text-xs"
              >
                <X className="h-4 w-4" />
                Close
              </button>
            </div>
            <div className="overflow-auto flex-1 flex items-center justify-center bg-[#F9F6F0] rounded-xl p-2">
              <img
                src={previewModalImage.imageDataUrl}
                alt={previewModalImage.title}
                className="max-w-full h-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
