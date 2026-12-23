import { motion } from 'framer-motion';
import { Check, CheckCircle2, Edit3, Loader2, Plus, RotateCcw, Save, Sparkles, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useGreenhouse } from '../hooks/useGreenhouse';
import { useLanguage } from '../hooks/useLanguage';
import type { CropProfile } from '../types';
import { resolveTranslationKey } from '../utils/i18nPath';

export function CropsPage() {
  const { t } = useLanguage();
  const {
    crops,
    activeCrop,
    dbLoading,
    dbError,
    clearDbError,
    selectCrop,
    saveCropRecipe,
    resetCropPreset,
    addCustomCrop,
  } = useGreenhouse();

  const [editingCrop, setEditingCrop] = useState<CropProfile | null>(null);
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customEmoji, setCustomEmoji] = useState('🌱');
  const [customMinTemp, setCustomMinTemp] = useState(18);
  const [customMaxTemp, setCustomMaxTemp] = useState(28);
  const [customMinHum, setCustomMinHum] = useState(55);
  const [customMaxHum, setCustomMaxHum] = useState(75);
  const [customLight, setCustomLight] = useState(16000);
  const [customSoil, setCustomSoil] = useState(65);
  const [savedBanner, setSavedBanner] = useState('');

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCrop) return;
    await saveCropRecipe(editingCrop);
    setEditingCrop(null);
    setSavedBanner(t.crops.savedSuccess);
    window.setTimeout(() => setSavedBanner(''), 3500);
  };

  const handleCreateCustom = async (e: FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    await addCustomCrop({
      defaultName: customName.trim(),
      emoji: customEmoji || '🌱',
      category: 'nursery',
      minTemp: customMinTemp,
      maxTemp: customMaxTemp,
      minHumidity: customMinHum,
      maxHumidity: customMaxHum,
      lightTarget: customLight,
      soilTarget: customSoil,
    });
    setCustomName('');
    setShowAddCustom(false);
    setSavedBanner(t.crops.savedSuccess);
    window.setTimeout(() => setSavedBanner(''), 3500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-[#132A1E] sm:text-3xl">{t.crops.title}</h1>
          <p className="mt-1 text-sm text-emerald-950/70">{t.crops.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddCustom((v) => !v)}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#1B4332] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#143326]"
        >
          <Plus className="h-5 w-5" />
          {t.crops.addCustomBtn}
        </button>
      </div>

      {dbLoading && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-900">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Syncing crop climate settings with Supabase...</span>
        </div>
      )}

      {dbError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-sm font-semibold text-red-900"
        >
          <span>{dbError}</span>
          <button type="button" onClick={clearDbError} className="rounded-lg p-1 hover:bg-red-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {savedBanner && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          {savedBanner}
        </div>
      )}

      {/* Custom Plant Form */}
      {showAddCustom && (
        <form
          onSubmit={(e) => void handleCreateCustom(e)}
          className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-md"
        >
          <h2 className="text-lg font-extrabold text-[#132A1E]">{t.crops.addCustomBtn}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-950">
                {t.crops.customPlantName}
              </label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Jasmine / Mint"
                className="min-h-[46px] w-full rounded-xl border border-emerald-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-950">Icon</label>
              <select
                value={customEmoji}
                onChange={(e) => setCustomEmoji(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-emerald-200 px-3 text-base"
              >
                <option value="🌱">🌱 Sprout</option>
                <option value="🌺">🌺 Flower</option>
                <option value="🫑">🫑 Capsicum</option>
                <option value="🍆">🍆 Brinjal</option>
                <option value="🌿">🌿 Herb</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-950">
                {t.crops.minTemp}
              </label>
              <input
                type="number"
                value={customMinTemp}
                onChange={(e) => setCustomMinTemp(Number(e.target.value))}
                className="min-h-[46px] w-full rounded-xl border border-emerald-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-950">
                {t.crops.maxTemp}
              </label>
              <input
                type="number"
                value={customMaxTemp}
                onChange={(e) => setCustomMaxTemp(Number(e.target.value))}
                className="min-h-[46px] w-full rounded-xl border border-emerald-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-950">
                {t.crops.minHumidity}
              </label>
              <input
                type="number"
                value={customMinHum}
                onChange={(e) => setCustomMinHum(Number(e.target.value))}
                className="min-h-[46px] w-full rounded-xl border border-emerald-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-950">
                {t.crops.maxHumidity}
              </label>
              <input
                type="number"
                value={customMaxHum}
                onChange={(e) => setCustomMaxHum(Number(e.target.value))}
                className="min-h-[46px] w-full rounded-xl border border-emerald-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-950">
                {t.crops.lightTarget}
              </label>
              <input
                type="number"
                step={500}
                value={customLight}
                onChange={(e) => setCustomLight(Number(e.target.value))}
                className="min-h-[46px] w-full rounded-xl border border-emerald-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-emerald-950">
                {t.crops.soilTarget}
              </label>
              <input
                type="number"
                value={customSoil}
                onChange={(e) => setCustomSoil(Number(e.target.value))}
                className="min-h-[46px] w-full rounded-xl border border-emerald-200 px-3 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 flex gap-3">
            <button
              type="submit"
              className="min-h-[46px] rounded-xl bg-[#1B4332] px-5 font-bold text-white"
            >
              {t.crops.saveRecipeBtn}
            </button>
            <button
              type="button"
              onClick={() => setShowAddCustom(false)}
              className="min-h-[46px] rounded-xl border border-emerald-200 px-5 font-bold text-emerald-950"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Crop Cards Grid */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {crops.map((crop) => {
          const isActive = crop.id === activeCrop.id;
          const isEditing = editingCrop?.id === crop.id;
          const displayName = crop.nameKey
            ? resolveTranslationKey(t, crop.nameKey)
            : crop.defaultName;
          const tip = resolveTranslationKey(t, crop.tipKey);

          return (
            <div
              key={crop.id}
              className={`flex flex-col justify-between rounded-3xl border p-5 shadow-sm transition ${
                isActive
                  ? 'border-emerald-500 bg-gradient-to-br from-white to-emerald-50/80 ring-2 ring-emerald-500/20'
                  : 'border-emerald-100 bg-white'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100/80 text-3xl">
                      {crop.emoji}
                    </span>
                    <div>
                      <h2 className="text-xl font-extrabold text-[#132A1E]">{displayName}</h2>
                      {isActive && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                          <Check className="h-3.5 w-3.5" />
                          {t.crops.activeBadge}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {!isEditing ? (
                  <>
                    <div className="mt-4 grid grid-cols-2 gap-2.5 text-sm">
                      <div className="rounded-2xl bg-emerald-50/60 p-3">
                        <p className="text-xs text-emerald-800/70">Temp</p>
                        <p className="font-extrabold text-emerald-950">
                          {crop.minTemp}–{crop.maxTemp} °C
                        </p>
                      </div>
                      <div className="rounded-2xl bg-emerald-50/60 p-3">
                        <p className="text-xs text-emerald-800/70">{t.dashboard.humidity}</p>
                        <p className="font-extrabold text-emerald-950">
                          {crop.minHumidity}–{crop.maxHumidity}%
                        </p>
                      </div>
                      <div className="rounded-2xl bg-emerald-50/60 p-3">
                        <p className="text-xs text-emerald-800/70">{t.crops.lightTarget}</p>
                        <p className="font-extrabold text-emerald-950">
                          {crop.lightTarget.toLocaleString()} lux
                        </p>
                      </div>
                      <div className="rounded-2xl bg-emerald-50/60 p-3">
                        <p className="text-xs text-emerald-800/70">{t.crops.soilTarget}</p>
                        <p className="font-extrabold text-emerald-950">{crop.soilTarget}%</p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        <strong>{t.crops.beginnerTip}:</strong> {tip}
                      </span>
                    </div>
                  </>
                ) : (
                  <form onSubmit={(e) => void handleSaveEdit(e)} className="mt-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="text-xs font-bold text-emerald-950">
                        {t.crops.minTemp}
                        <input
                          type="number"
                          value={editingCrop.minTemp}
                          onChange={(e) =>
                            setEditingCrop({ ...editingCrop, minTemp: Number(e.target.value) })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-emerald-200 px-2.5 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-emerald-950">
                        {t.crops.maxTemp}
                        <input
                          type="number"
                          value={editingCrop.maxTemp}
                          onChange={(e) =>
                            setEditingCrop({ ...editingCrop, maxTemp: Number(e.target.value) })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-emerald-200 px-2.5 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-emerald-950">
                        {t.crops.minHumidity}
                        <input
                          type="number"
                          value={editingCrop.minHumidity}
                          onChange={(e) =>
                            setEditingCrop({ ...editingCrop, minHumidity: Number(e.target.value) })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-emerald-200 px-2.5 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-emerald-950">
                        {t.crops.maxHumidity}
                        <input
                          type="number"
                          value={editingCrop.maxHumidity}
                          onChange={(e) =>
                            setEditingCrop({ ...editingCrop, maxHumidity: Number(e.target.value) })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-emerald-200 px-2.5 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-emerald-950">
                        {t.crops.lightTarget}
                        <input
                          type="number"
                          step={500}
                          value={editingCrop.lightTarget}
                          onChange={(e) =>
                            setEditingCrop({ ...editingCrop, lightTarget: Number(e.target.value) })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-emerald-200 px-2.5 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-emerald-950">
                        {t.crops.soilTarget}
                        <input
                          type="number"
                          value={editingCrop.soilTarget}
                          onChange={(e) =>
                            setEditingCrop({ ...editingCrop, soilTarget: Number(e.target.value) })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-emerald-200 px-2.5 text-sm"
                        />
                      </label>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="submit"
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1B4332] px-3 text-xs font-bold text-white"
                      >
                        <Save className="h-4 w-4" />
                        {t.crops.saveRecipeBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCrop(null)}
                        className="min-h-[44px] rounded-xl border border-emerald-200 px-3 text-xs font-bold"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {!isEditing && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void selectCrop(crop.id)}
                    className={`min-h-[48px] flex-1 rounded-2xl px-4 py-2.5 text-sm font-bold transition ${
                      isActive
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-[#1B4332] text-white hover:bg-[#143326]'
                    }`}
                  >
                    {isActive ? t.crops.activeBadge : t.crops.selectCropBtn}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingCrop({ ...crop })}
                    className="inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border border-emerald-200 bg-white px-3.5 text-sm font-bold text-emerald-950 hover:bg-emerald-50"
                    title={t.crops.editRecipeBtn}
                  >
                    <Edit3 className="h-4 w-4" />
                    {t.crops.editRecipeBtn}
                  </button>

                  {!crop.isCustom && (
                    <button
                      type="button"
                      onClick={() => void resetCropPreset(crop.id)}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-emerald-200 bg-white px-3 text-emerald-800 hover:bg-emerald-50"
                      title={t.crops.resetPresetBtn}
                      aria-label={t.crops.resetPresetBtn}
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
