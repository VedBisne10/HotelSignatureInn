import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Bot, Plus, Trash2, Utensils } from 'lucide-react';
import { DepartmentBadge } from '../../components/common/StatusBadge';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  AiRoutingPreviewResult,
  ApiSuccessResponse,
  KnowledgeCategory,
  KnowledgeItem,
} from '../../types';

const CATEGORIES: { value: KnowledgeCategory; label: string }[] = [
  { value: 'restaurant_menu', label: 'In-Room Dining / Menu Item' },
  { value: 'wifi', label: 'Wi-Fi & Connectivity' },
  { value: 'timings', label: 'Hotel & Facility Timings' },
  { value: 'amenities', label: 'Spa, Pool & Amenities' },
  { value: 'policies', label: 'Guest Policies' },
  { value: 'concierge_faq', label: 'Concierge & Local Guide' },
  { value: 'general', label: 'General Information' },
];

export const KnowledgeAndMenuTab: React.FC = () => {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [category, setCategory] = useState<KnowledgeCategory>('restaurant_menu');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [samplePrompt, setSamplePrompt] = useState(
    'Hola, quisiera pedir una sopa de pollo por favor'
  );
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewResult, setPreviewResult] = useState<AiRoutingPreviewResult | null>(null);

  const loadItems = useCallback(async () => {
    try {
      const res = await staffApi.get<ApiSuccessResponse<KnowledgeItem[]>>(
        '/knowledge-base?includeInactive=true'
      );
      setItems(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load knowledge base'));
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await staffApi.post('/knowledge-base', {
        category,
        title: title.trim(),
        content: content.trim(),
        price:
          category === 'restaurant_menu' && price !== '' ? Number(price) : undefined,
        currency: 'USD',
        isAvailable: true,
      });
      setTitle('');
      setContent('');
      setPrice('');
      await loadItems();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save entry'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (item: KnowledgeItem) => {
    try {
      await staffApi.patch(`/knowledge-base/${item._id}`, {
        isAvailable: !item.isAvailable,
      });
      await loadItems();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update availability'));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await staffApi.delete(`/knowledge-base/${id}`);
      await loadItems();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete entry'));
    }
  };

  const handleRunPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!samplePrompt.trim()) return;
    setPreviewLoading(true);
    setError(null);
    try {
      const res = await staffApi.post<ApiSuccessResponse<AiRoutingPreviewResult>>(
        '/ai/preview',
        {
          guestMessage: samplePrompt.trim(),
          roomNumber: '101',
          guestFirstName: 'John',
          guestLastName: 'Winston',
        }
      );
      setPreviewResult(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'AI preview failed'));
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* AI Routing Live Sandbox */}
      <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="h-8 w-8 rounded-xl bg-champagne-50 border border-champagne-200 flex items-center justify-center text-champagne-600">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-serif text-base font-semibold text-stone-900">
              Multilingual AI Concierge & Routing Sandbox
            </h2>
            <p className="text-xs text-stone-500">
              Preview how the AI responds and routes guest messages before going live
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleRunPreview(e)} className="flex flex-wrap gap-2.5 mt-3">
          <input
            type="text"
            value={samplePrompt}
            onChange={(e) => setSamplePrompt(e.target.value)}
            placeholder="Test any guest question or order in any language..."
            className="flex-1 min-w-[240px] rounded-xl border border-stone-300 bg-ivory-50 px-3.5 py-2.5 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={previewLoading}
            className="rounded-xl bg-espresso-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-espresso-800 disabled:opacity-50 shadow-sm"
          >
            {previewLoading ? 'Simulating...' : 'Simulate AI Routing'}
          </button>
        </form>

        {previewResult && (
          <div className="mt-4 rounded-2xl border border-champagne-200/80 bg-ivory-50 p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-stone-600">
              <span>
                Detected Language:{' '}
                <strong className="text-stone-900">
                  {previewResult.detectedLanguage.toUpperCase()}
                </strong>
              </span>
              <span>•</span>
              <span>
                Intent: <strong className="text-stone-900">{previewResult.intent}</strong>
              </span>
              {previewResult.routing.department && (
                <>
                  <span>•</span>
                  <DepartmentBadge department={previewResult.routing.department} />
                </>
              )}
            </div>
            <div className="text-stone-800">
              <strong>Concierge Reply:</strong> {previewResult.replyToGuest}
            </div>
            {previewResult.routing.formattedRequest && (
              <div className="text-emerald-800 font-medium">
                <strong>English Staff Ticket:</strong> {previewResult.routing.formattedRequest}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Create Form */}
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="lg:col-span-5 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
            <Plus className="h-4 w-4 text-champagne-600" />
            <h3 className="font-serif text-base font-semibold text-stone-900">
              Add Hotel Guide or Dining Dish
            </h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as KnowledgeCategory)}
              className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Title / Dish Name *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Truffle Mushroom Risotto or Spa Timings"
              className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            />
          </div>

          {category === 'restaurant_menu' && (
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Price (USD)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 18"
                className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Description / Policy Details *
            </label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write accurate details that the AI Concierge will reference when assisting guests..."
              className="w-full rounded-xl border border-stone-300 bg-ivory-50 px-3 py-2 text-xs text-stone-800 focus:border-champagne-500 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-espresso-900 py-2.5 text-xs font-semibold text-white hover:bg-espresso-800 disabled:opacity-50 shadow-sm"
          >
            {saving ? 'Publishing...' : 'Publish to Concierge Knowledge Base'}
          </button>
        </form>

        {/* Items List */}
        <div className="lg:col-span-7 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-luxury space-y-3">
          <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
            <BookOpen className="h-4 w-4 text-champagne-600" />
            <h3 className="font-serif text-base font-semibold text-stone-900">
              Published Hotel Guide & Dining Menu ({items.length})
            </h3>
          </div>

          {items.map((item) => (
            <div
              key={item._id}
              className="rounded-xl border border-stone-200/90 bg-ivory-50/70 p-4 flex items-start justify-between gap-3 hover:border-champagne-200 transition"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-champagne-50 border border-champagne-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-champagne-700">
                    {item.category.replace('_', ' ')}
                  </span>
                  <span className="text-sm font-semibold text-stone-900">{item.title}</span>
                  {typeof item.price === 'number' && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-champagne-700">
                      <Utensils className="h-3 w-3" />${item.price}
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">{item.content}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.category === 'restaurant_menu' && (
                  <button
                    type="button"
                    onClick={() => void handleToggleAvailability(item)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      item.isAvailable
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-stone-200 bg-stone-100 text-stone-500'
                    }`}
                  >
                    {item.isAvailable ? 'Available' : 'Unavailable'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete(item._id)}
                  className="rounded-lg border border-stone-200 bg-white p-1.5 text-stone-400 hover:text-rose-600 hover:border-rose-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
