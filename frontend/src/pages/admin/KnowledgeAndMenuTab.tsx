import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Plus, Trash2, Utensils } from 'lucide-react';
import { extractErrorMessage, staffApi } from '../../services/api';
import {
  ApiSuccessResponse,
  KnowledgeCategory,
  KnowledgeItem,
} from '../../types';

const CATEGORIES: { value: KnowledgeCategory; label: string }[] = [
  { value: 'restaurant_menu', label: 'Restaurant Menu Item' },
  { value: 'wifi', label: 'Wi-Fi Details' },
  { value: 'timings', label: 'Hotel Timings' },
  { value: 'amenities', label: 'Amenities & Services' },
  { value: 'policies', label: 'Hotel Policies' },
  { value: 'concierge_faq', label: 'Concierge & Local Info' },
  { value: 'general', label: 'General Info' },
];

export const KnowledgeAndMenuTab: React.FC = () => {
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [category, setCategory] = useState<KnowledgeCategory>('restaurant_menu');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    try {
      const res = await staffApi.get<ApiSuccessResponse<KnowledgeItem[]>>(
        '/knowledge-base?includeInactive=true'
      );
      setItems(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load hotel info'));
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
      setError(extractErrorMessage(err, 'Failed to save item'));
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
      setError(extractErrorMessage(err, 'Failed to delete item'));
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-300 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Add Info / Dish Form */}
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="lg:col-span-5 card-surface p-6 space-y-4 h-fit border-t-4 border-t-[#C89B3C]"
        >
          <div className="flex items-center gap-2 border-b border-[#E2DACB] pb-3">
            <Plus className="h-5 w-5 text-[#C89B3C]" />
            <h3 className="font-serif text-lg font-bold text-[#111111]">
              Add Hotel Info or Menu Item
            </h3>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">Type</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as KnowledgeCategory)}
              className="input-field"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Title / Dish Name *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Chicken Soup or Pool Timings"
              className="input-field"
            />
          </div>

          {category === 'restaurant_menu' && (
            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                Price (USD)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 12"
                className="input-field"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">
              Description / Details *
            </label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Details that the AI Concierge will share with guests..."
              className="input-field"
            />
          </div>

          <button type="submit" disabled={saving} className="btn-gold w-full py-3">
            {saving ? 'Saving...' : 'Save Item'}
          </button>
        </form>

        {/* Right: Saved Items List */}
        <div className="lg:col-span-7 card-surface p-6 space-y-3 border-t-4 border-t-[#111111]">
          <div className="flex items-center gap-2 border-b border-[#E2DACB] pb-3">
            <BookOpen className="h-5 w-5 text-[#C89B3C]" />
            <h3 className="font-serif text-lg font-bold text-[#111111]">
              Hotel Info & Restaurant Menu ({items.length})
            </h3>
          </div>

          {items.map((item) => (
            <div
              key={item._id}
              className="rounded-2xl border border-[#E2DACB] bg-[#F9F6F0] p-4 flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#111111] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#F5D061]">
                    {item.category.replace('_', ' ')}
                  </span>
                  <span className="text-sm font-bold text-[#111111]">{item.title}</span>
                  {typeof item.price === 'number' && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9A7018]">
                      <Utensils className="h-3.5 w-3.5" />${item.price}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-700 leading-relaxed">{item.content}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.category === 'restaurant_menu' && (
                  <button
                    type="button"
                    onClick={() => void handleToggleAvailability(item)}
                    className={
                      item.isAvailable
                        ? 'btn-outline !py-1 !px-2.5 !text-xs'
                        : 'btn-danger !py-1 !px-2.5 !text-xs'
                    }
                  >
                    {item.isAvailable ? 'Available' : 'Sold Out'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete(item._id)}
                  className="btn-danger !p-2"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
