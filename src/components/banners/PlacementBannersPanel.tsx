'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import type { RuleGroupType } from 'react-querybuilder';
import QualificationBuilder, {
  EMPTY_QUALIFICATION_QUERY,
  fromStoredQualification,
  toStoredQualification,
} from '@/components/coupons/QualificationBuilder';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import { useMyPermissions } from '@/hooks/useMyPermissions';
import {
  createPlacementBanner,
  deactivatePlacementBanner,
  editPlacementBanner,
  publishPlacementBanner,
  searchPlacementBanners,
} from '@/services/bannerService';
import type { BannerPlacement, PlacementBanner, PlacementBannerPayload } from '@/types/banner';
import { getApiErrorDetail } from '@/utils/apiError';
import { formatUnixForIstDatetimeLocal, formatUnixSeconds, parseIstDatetimeLocal } from '@/utils/datetime';
import { hasPermission } from '@/utils/permissions';

type FormState = {
  name: string;
  ctaLink: string;
  startsAt: string;
  endsAt: string;
  dailyStart: string;
  dailyEnd: string;
  priority: string;
  isActive: boolean;
};

const EMPTY_FORM: FormState = {
  name: '',
  ctaLink: '',
  startsAt: '',
  endsAt: '',
  dailyStart: '',
  dailyEnd: '',
  priority: '0',
  isActive: false,
};

function minuteToTime(minute: number | null): string {
  if (minute == null) return '';
  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function timeToMinute(value: string): number | null {
  if (!value) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  return hours * 60 + minutes;
}

function formFromBanner(banner: PlacementBanner): FormState {
  return {
    name: banner.name,
    ctaLink: banner.cta_link ?? '',
    startsAt: formatUnixForIstDatetimeLocal(banner.starts_at),
    endsAt: formatUnixForIstDatetimeLocal(banner.ends_at),
    dailyStart: minuteToTime(banner.daily_start_minute),
    dailyEnd: minuteToTime(banner.daily_end_minute),
    priority: String(banner.priority ?? 0),
    isActive: banner.is_active,
  };
}

function isLottieFile(file: File | null) {
  if (!file) return false;
  const name = file.name.toLowerCase();
  return file.type.includes('json') || name.endsWith('.json') || name.endsWith('.lottie');
}

export default function PlacementBannersPanel({ placement }: { placement: BannerPlacement }) {
  const { permissions } = useMyPermissions();
  const canWrite = hasPermission(permissions, `${placement}_banners:write`);
  const isHero = placement === 'hero';
  const noun = isHero ? 'hero' : 'carousel';
  const [banners, setBanners] = useState<PlacementBanner[]>([]);
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [editing, setEditing] = useState<PlacementBanner | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [qualification, setQualification] = useState<RuleGroupType>(EMPTY_QUALIFICATION_QUERY);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await searchPlacementBanners(placement, {
        search_query: query.trim(),
        is_active: activeFilter === 'all' ? undefined : activeFilter === 'active',
      });
      setBanners(rows);
      setListError(null);
    } catch (err) {
      setListError(getApiErrorDetail(err, `Failed to load ${noun} banners`));
    } finally {
      setLoading(false);
    }
  }, [activeFilter, noun, placement, query]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!file || isLottieFile(file)) {
      setPreviewUrl(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const resetForm = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setQualification(EMPTY_QUALIFICATION_QUERY);
    setFile(null);
    setFormError(null);
    setFormKey((value) => value + 1);
  };

  const startEdit = (banner: PlacementBanner) => {
    setEditing(banner);
    setForm(formFromBanner(banner));
    setQualification(fromStoredQualification(banner.qualification));
    setFile(null);
    setFormError(null);
    setFormKey((value) => value + 1);
    document.getElementById(`${placement}-banner-editor`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const buildPayload = (): PlacementBannerPayload | null => {
    const editingFallback = Boolean(editing?.is_fallback);
    const dailyStart = timeToMinute(form.dailyStart);
    const dailyEnd = timeToMinute(form.dailyEnd);
    if (!editingFallback) {
      if ((form.dailyStart && dailyStart == null) || (form.dailyEnd && dailyEnd == null)) {
        setFormError('Enter both daily times, or leave both empty.');
        return null;
      }
      if ((dailyStart == null) !== (dailyEnd == null)) {
        setFormError('Enter both daily times, or leave both empty.');
        return null;
      }
    }
    const payload: PlacementBannerPayload = {
      name: form.name.trim(),
      cta_link: form.ctaLink.trim() || null,
      qualification: editingFallback ? null : toStoredQualification(qualification),
      starts_at: editingFallback ? null : parseIstDatetimeLocal(form.startsAt) ?? null,
      ends_at: editingFallback ? null : parseIstDatetimeLocal(form.endsAt) ?? null,
      daily_start_minute: editingFallback ? null : dailyStart,
      daily_end_minute: editingFallback ? null : dailyEnd,
      priority: editingFallback ? 0 : Number(form.priority) || 0,
      is_active: editingFallback ? Boolean(editing?.is_active) : form.isActive,
    };
    return payload;
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setFormError('Name is required.');
      return;
    }
    const payload = buildPayload();
    if (!payload) return;
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await editPlacementBanner(placement, editing.id, payload, file);
      } else {
        await createPlacementBanner(placement, payload, file);
      }
      resetForm();
      await load();
    } catch (err) {
      setFormError(getApiErrorDetail(err, `Failed to save ${noun} banner`));
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (banner: PlacementBanner, active: boolean) => {
    try {
      if (active) await publishPlacementBanner(placement, banner.id);
      else await deactivatePlacementBanner(placement, banner.id);
      if (editing?.id === banner.id) {
        setEditing({ ...banner, is_active: active });
        setForm((current) => ({ ...current, isActive: active }));
      }
      await load();
    } catch (err) {
      setListError(getApiErrorDetail(err, active ? 'Failed to publish banner' : 'Failed to deactivate banner'));
    }
  };

  const shownImage = previewUrl || (!isLottieFile(file) && editing?.media_type !== 'lottie' ? editing?.media_url : null) || null;
  const lottieLabel = file && isLottieFile(file)
    ? file.name
    : editing?.media_type === 'lottie'
      ? 'Lottie animation'
      : null;
  const inputClass = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-[#5F22D9] focus:ring-2 focus:ring-[#5F22D9]/15';
  const accept = isHero ? 'image/jpeg,image/png,application/json,.json,.lottie' : 'image/jpeg,image/png';

  return (
    <div className={`grid items-start gap-4 ${canWrite ? 'xl:grid-cols-[22rem_minmax(0,1fr)]' : ''}`}>
      <aside className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="space-y-3 border-b border-gray-100 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Library</h2>
              <p className="text-xs text-gray-500">{banners.length} {noun}{banners.length === 1 ? '' : 's'}</p>
            </div>
            {canWrite ? (
              <button
                type="button"
                onClick={resetForm}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  editing ? 'bg-[#5F22D9] text-white hover:bg-[#4c1bb0]' : 'bg-gray-100 text-gray-700'
                }`}
              >
                <PlusIcon className="h-3.5 w-3.5" />
                New
              </button>
            ) : null}
          </div>
          <div className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name"
              className={`${inputClass} pl-9`}
            />
          </div>
          <div className="grid grid-cols-3 rounded-xl bg-gray-100 p-1 text-xs font-medium">
            {(['all', 'active', 'inactive'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setActiveFilter(value)}
                className={`rounded-lg py-1.5 capitalize transition ${
                  activeFilter === value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner />
          </div>
        ) : listError ? (
          <p className="px-4 py-8 text-sm text-red-600">{listError}</p>
        ) : banners.length === 0 ? (
          <p className="px-4 py-8 text-sm text-gray-500">No {noun} banners match this search.</p>
        ) : (
          <ul className="max-h-[40rem] divide-y divide-gray-100 overflow-y-auto">
            {banners.map((banner) => {
              const selected = editing?.id === banner.id;
              return (
                <li key={banner.id}>
                  <div
                    className={`flex gap-3 p-3 transition duration-200 ${
                      selected ? 'bg-[#5F22D9]/[0.06]' : 'bg-white hover:bg-gray-50'
                    } ${canWrite ? 'cursor-pointer' : ''}`}
                    onClick={() => canWrite && startEdit(banner)}
                  >
                    {banner.media_url && banner.media_type !== 'lottie' ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={banner.media_url} alt="" className="h-16 w-[3.2rem] shrink-0 rounded-xl object-cover" />
                    ) : (
                      <div className="flex h-16 w-[3.2rem] shrink-0 items-center justify-center rounded-xl bg-gray-100 text-[10px] font-medium text-gray-400">
                        {banner.media_type === 'lottie' ? 'JSON' : ''}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-gray-900">{banner.name}</p>
                        {banner.is_fallback ? (
                          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                            Fallback
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-gray-500">
                        <StatusPill active={banner.is_active} />
                        {banner.is_fallback ? null : (
                          <>
                            <span className="mx-1.5 text-gray-300">·</span>
                            Priority {banner.priority}
                          </>
                        )}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-gray-400">
                        {banner.is_fallback ? 'Shown to everyone' : banner.created_by_name || 'Unknown creator'}
                        {banner.starts_at ? ` · ${formatUnixSeconds(banner.starts_at)}` : ''}
                      </p>
                      {canWrite && !banner.is_fallback ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {banner.is_active ? (
                            <button
                              type="button"
                              className="rounded-lg bg-red-50 px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200 transition hover:bg-red-100"
                              onClick={(event) => {
                                event.stopPropagation();
                                setActive(banner, false);
                              }}
                            >
                              Deactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="rounded-lg bg-white px-2 py-1 text-xs font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50"
                              onClick={(event) => {
                                event.stopPropagation();
                                setActive(banner, true);
                              }}
                            >
                              Publish
                            </button>
                          )}
                        </div>
                      ) : canWrite && banner.is_fallback && !banner.is_active ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            className="rounded-lg bg-white px-2 py-1 text-xs font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50"
                            onClick={(event) => {
                              event.stopPropagation();
                              setActive(banner, true);
                            }}
                          >
                            Publish
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      {canWrite ? (
        <form
          id={`${placement}-banner-editor`}
          key={formKey}
          onSubmit={save}
          className={`banner-swap overflow-hidden rounded-2xl border bg-white shadow-sm ${
            editing ? 'border-[#5F22D9] shadow-[#5F22D9]/10' : 'border-gray-200'
          }`}
        >
          <div className={`flex items-start gap-4 px-5 py-4 ${editing ? 'bg-[#5F22D9] text-white' : 'border-b border-gray-100 bg-gray-50 text-gray-900'}`}>
            {shownImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shownImage} alt="" className="h-20 w-16 shrink-0 rounded-xl object-cover ring-2 ring-white/40" />
            ) : (
              <div className={`flex h-20 w-16 shrink-0 items-center justify-center rounded-xl text-[10px] font-medium ${editing ? 'bg-white/15 text-white/80' : 'bg-white text-gray-400 ring-1 ring-gray-200'}`}>
                {lottieLabel ? 'Lottie' : isHero ? 'Hero' : 'Wide'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${editing ? 'text-white/70' : 'text-[#5F22D9]'}`}>
                {editing?.is_fallback ? 'Editing fallback banner' : editing ? 'Editing existing banner' : `New ${noun}`}
              </p>
              <h2 className="mt-1 truncate text-lg font-semibold">
                {editing ? editing.name : `Create a ${noun}`}
              </h2>
            </div>
            {editing ? (
              <button type="button" onClick={resetForm} className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25">
                Close
              </button>
            ) : null}
          </div>

          <div className="space-y-6 p-5">
            <Section title="Creative">
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_9rem]">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Name">
                    <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} required />
                  </Field>
                  <Field
                    label={isHero ? 'Image or Lottie' : 'Image'}
                    hint={isHero ? 'JPEG, PNG, or a Lottie .json / .lottie file.' : 'JPEG or PNG.'}
                  >
                    <input
                      type="file"
                      accept={accept}
                      onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                      className="w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#5F22D9]/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#5F22D9]"
                    />
                  </Field>
                </div>
                <div className="mx-auto aspect-[4/5] w-full max-w-[9rem] overflow-hidden rounded-2xl bg-gray-100 ring-1 ring-gray-200">
                  {shownImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={shownImage} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center px-3 text-center text-[11px] text-gray-400">
                      {lottieLabel || 'Preview'}
                    </div>
                  )}
                </div>
              </div>
            </Section>

            <Section title="Link">
              <Field label="CTA link" hint="Pressing the banner opens this link. A Plenti app link opens in the app. Any other link opens in the browser.">
                <input value={form.ctaLink} onChange={(event) => setForm({ ...form, ctaLink: event.target.value })} className={inputClass} placeholder="plenti-app://app/..." />
              </Field>
            </Section>

            {editing?.is_fallback ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                <p className="text-sm font-medium text-amber-900">Fallback banner</p>
                <p className="text-xs text-amber-800">This is the default hero for everyone. It can be edited, and it cannot be removed.</p>
              </div>
            ) : (
              <>
                <Section title="Schedule">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Priority" hint="A high number implies higher priority.">
                      <select
                        value={form.priority}
                        onChange={(event) => setForm({ ...form, priority: event.target.value })}
                        className={inputClass}
                      >
                        {['0', '1', '2', '3', '4', '5']
                          .concat(form.priority && !['0', '1', '2', '3', '4', '5'].includes(form.priority) ? [form.priority] : [])
                          .map((value) => (
                            <option key={value} value={value}>{value}</option>
                          ))}
                      </select>
                    </Field>
                    <Field label="Starts">
                      <input type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} className={inputClass} />
                    </Field>
                    <Field label="Ends">
                      <input type="datetime-local" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} className={inputClass} />
                    </Field>
                  </div>
                  <p className="text-xs text-gray-500">Daily hours are optional. Leave both empty to show all day.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Daily from">
                      <input type="time" value={form.dailyStart} onChange={(event) => setForm({ ...form, dailyStart: event.target.value })} className={inputClass} />
                    </Field>
                    <Field label="Daily until">
                      <input type="time" value={form.dailyEnd} onChange={(event) => setForm({ ...form, dailyEnd: event.target.value })} className={inputClass} />
                    </Field>
                  </div>
                </Section>

                <Section title="Audience">
                  <QualificationBuilder
                    query={qualification}
                    onChange={setQualification}
                    includeUserId
                    hint="Service location, user id, new user, and order count. Empty means everyone."
                  />
                </Section>

                <div className="flex items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">Show in the app</p>
                    <p className="text-xs text-gray-500">On means this banner can appear for people who qualify.</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.isActive}
                    onClick={() => setForm({ ...form, isActive: !form.isActive })}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition ${form.isActive ? 'bg-[#5F22D9]' : 'bg-gray-300'}`}
                  >
                    <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${form.isActive ? 'left-5' : 'left-0.5'}`} />
                  </button>
                </div>
              </>
            )}

            {formError ? <p className="text-sm text-red-600">{formError}</p> : null}

            <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-4">
              {editing ? (
                <button type="button" onClick={resetForm} className="rounded-xl px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-100">
                  Cancel
                </button>
              ) : null}
              <button type="submit" disabled={saving} className="rounded-xl bg-[#5F22D9] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4c1bb0] disabled:opacity-60">
                {saving ? 'Saving…' : editing ? 'Save changes' : `Create ${noun}`}
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function StatusPill({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${active ? 'text-emerald-700' : 'text-gray-500'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-gray-300'}`} />
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-gray-100 pt-5 first:border-t-0 first:pt-0">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-400">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-medium text-gray-700">
      {label}
      <div className="mt-1.5">{children}</div>
      {hint ? <p className="mt-1 font-normal leading-4 text-gray-500">{hint}</p> : null}
    </label>
  );
}
