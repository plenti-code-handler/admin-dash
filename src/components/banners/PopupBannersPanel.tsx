'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { RuleGroupType } from 'react-querybuilder';
import QualificationBuilder, {
  EMPTY_QUALIFICATION_QUERY,
  fromStoredQualification,
  toStoredQualification,
} from '@/components/coupons/QualificationBuilder';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import { useMyPermissions } from '@/hooks/useMyPermissions';
import {
  createPopupBanner,
  deactivatePopupBanner,
  editPopupBanner,
  notifyPopupBanner,
  publishPopupBanner,
  searchPopupBanners,
} from '@/services/popupBannerService';
import type { PopupBannerCampaign, PopupBannerPayload } from '@/types/banner';
import { getApiErrorDetail } from '@/utils/apiError';
import { formatUnixForIstDatetimeLocal, formatUnixSeconds, parseIstDatetimeLocal } from '@/utils/datetime';
import { hasPermission } from '@/utils/permissions';

type FormState = {
  name: string;
  ctaLabel: string;
  ctaLink: string;
  maxImpressions: string;
  startsAt: string;
  endsAt: string;
  dailyStart: string;
  dailyEnd: string;
  priority: string;
  isActive: boolean;
};

const EMPTY_FORM: FormState = {
  name: '',
  ctaLabel: '',
  ctaLink: '',
  maxImpressions: '1',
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

function formFromCampaign(campaign: PopupBannerCampaign): FormState {
  return {
    name: campaign.name,
    ctaLabel: campaign.cta_label ?? '',
    ctaLink: campaign.cta_link ?? '',
    maxImpressions: campaign.max_impressions == null ? '' : String(campaign.max_impressions),
    startsAt: formatUnixForIstDatetimeLocal(campaign.starts_at),
    endsAt: formatUnixForIstDatetimeLocal(campaign.ends_at),
    dailyStart: minuteToTime(campaign.daily_start_minute),
    dailyEnd: minuteToTime(campaign.daily_end_minute),
    priority: String(campaign.priority ?? 0),
    isActive: campaign.is_active,
  };
}

export default function PopupBannersPanel() {
  const { permissions } = useMyPermissions();
  const canWrite = hasPermission(permissions, 'popup_banners:write');
  const [campaigns, setCampaigns] = useState<PopupBannerCampaign[]>([]);
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [editing, setEditing] = useState<PopupBannerCampaign | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [qualification, setQualification] = useState<RuleGroupType>(EMPTY_QUALIFICATION_QUERY);
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushingId, setPushingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await searchPopupBanners({
        search_query: query.trim(),
        is_active: activeFilter === 'all' ? undefined : activeFilter === 'active',
      });
      setCampaigns(rows);
      setListError(null);
    } catch (err) {
      setListError(getApiErrorDetail(err, 'Failed to load popup banners'));
    } finally {
      setLoading(false);
    }
  }, [activeFilter, query]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setQualification(EMPTY_QUALIFICATION_QUERY);
    setFile(null);
    setFormError(null);
  };

  const startEdit = (campaign: PopupBannerCampaign) => {
    setEditing(campaign);
    setForm(formFromCampaign(campaign));
    setQualification(fromStoredQualification(campaign.qualification));
    setFile(null);
    setFormError(null);
  };

  const buildPayload = (): PopupBannerPayload | null => {
    const dailyStart = timeToMinute(form.dailyStart);
    const dailyEnd = timeToMinute(form.dailyEnd);
    if ((form.dailyStart && dailyStart == null) || (form.dailyEnd && dailyEnd == null)) {
      setFormError('Enter both daily times, or leave both empty.');
      return null;
    }
    if ((dailyStart == null) !== (dailyEnd == null)) {
      setFormError('Enter both daily times, or leave both empty.');
      return null;
    }
    const maxImpressions = form.maxImpressions.trim() ? Number(form.maxImpressions) : null;
    if (maxImpressions != null && (!Number.isInteger(maxImpressions) || maxImpressions < 1)) {
      setFormError('Times to show must be at least 1.');
      return null;
    }
    return {
      name: form.name.trim(),
      cta_label: form.ctaLabel.trim() || null,
      cta_link: form.ctaLink.trim() || null,
      qualification: toStoredQualification(qualification),
      max_impressions: maxImpressions,
      starts_at: parseIstDatetimeLocal(form.startsAt) ?? null,
      ends_at: parseIstDatetimeLocal(form.endsAt) ?? null,
      daily_start_minute: dailyStart,
      daily_end_minute: dailyEnd,
      priority: Number(form.priority) || 0,
      is_active: form.isActive,
    };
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
        await editPopupBanner(editing.id, payload, file);
      } else {
        await createPopupBanner(payload, file);
      }
      resetForm();
      await load();
    } catch (err) {
      setFormError(getApiErrorDetail(err, 'Failed to save popup banner'));
    } finally {
      setSaving(false);
    }
  };

  const pushBanner = async (campaign: PopupBannerCampaign) => {
    setPushingId(campaign.id);
    setNotice(null);
    try {
      await notifyPopupBanner(campaign.id);
      setListError(null);
      setNotice(`Sent “${campaign.name}” to the app.`);
    } catch (err) {
      setListError(getApiErrorDetail(err, 'Failed to send popup banner'));
    } finally {
      setPushingId(null);
    }
  };

  const setActive = async (campaign: PopupBannerCampaign, active: boolean) => {
    try {
      if (active) await publishPopupBanner(campaign.id);
      else await deactivatePopupBanner(campaign.id);
      await load();
    } catch (err) {
      setListError(getApiErrorDetail(err, active ? 'Failed to publish banner' : 'Failed to deactivate banner'));
    }
  };

  const inputClass = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm';

  return (
    <div className={`grid items-start gap-4 ${canWrite ? 'lg:grid-cols-[17rem_minmax(0,1fr)]' : ''}`}>
      <aside className="overflow-hidden rounded-xl border border-gray-200 bg-white lg:sticky lg:top-4">
        <div className="space-y-2 border-b border-gray-100 p-3">
          <h2 className="text-sm font-semibold text-gray-900">Search</h2>
          {notice ? <p className="text-xs text-green-700">{notice}</p> : null}
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name"
            className={inputClass}
          />
          <select
            value={activeFilter}
            onChange={(event) => setActiveFilter(event.target.value as 'all' | 'active' | 'inactive')}
            className={inputClass}
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        {loading ? (
          <div className="flex justify-center py-10">
            <LoadingSpinner />
          </div>
        ) : listError ? (
          <p className="px-3 py-6 text-sm text-red-600">{listError}</p>
        ) : campaigns.length === 0 ? (
          <p className="px-3 py-6 text-sm text-gray-500">No popup banners yet.</p>
        ) : (
          <ul className="max-h-[32rem] divide-y divide-gray-100 overflow-y-auto">
            {campaigns.map((campaign) => (
              <li key={campaign.id} className="flex gap-3 p-3">
                {campaign.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={campaign.image_url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="h-12 w-12 shrink-0 rounded-lg bg-gray-100" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-gray-900">{campaign.name}</p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${campaign.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      {campaign.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Priority {campaign.priority}
                    {campaign.starts_at ? ` · ${formatUnixSeconds(campaign.starts_at)}` : ''}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    Created by {campaign.created_by_name || 'unknown'}
                  </p>
                  {canWrite ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button type="button" className="rounded-md bg-[#5F22D9] px-2 py-1 text-xs font-medium text-white" onClick={() => startEdit(campaign)}>
                        Edit
                      </button>
                      {campaign.is_active ? (
                        <>
                          <button
                            type="button"
                            className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
                            disabled={pushingId === campaign.id}
                            onClick={() => pushBanner(campaign)}
                          >
                            {pushingId === campaign.id ? 'Sending…' : 'Push'}
                          </button>
                          <button type="button" className="rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200" onClick={() => setActive(campaign, false)}>
                            Deactivate
                          </button>
                        </>
                      ) : (
                        <button type="button" className="rounded-md bg-white px-2 py-1 text-xs font-medium text-gray-700 ring-1 ring-inset ring-gray-300" onClick={() => setActive(campaign, true)}>
                          Publish
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {canWrite ? (
        <form
          onSubmit={save}
          className="rounded-xl border border-[#5F22D9]/20 bg-[#5F22D9]/[0.04] p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">
              {editing ? 'Edit popup' : 'New popup'}
            </h2>
            {editing ? (
              <button type="button" className="text-xs text-gray-500" onClick={resetForm}>
                Cancel
              </button>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} required />
            </Field>
            <Field label="Image">
              <input type="file" accept="image/jpeg,image/png" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="w-full text-sm" />
            </Field>
            <Field label="CTA label">
              <input value={form.ctaLabel} onChange={(event) => setForm({ ...form, ctaLabel: event.target.value })} className={inputClass} />
            </Field>
            <Field label="CTA link">
              <input value={form.ctaLink} onChange={(event) => setForm({ ...form, ctaLink: event.target.value })} className={inputClass} />
            </Field>
            <Field label="Times to show">
              <input value={form.maxImpressions} onChange={(event) => setForm({ ...form, maxImpressions: event.target.value })} inputMode="numeric" className={inputClass} />
            </Field>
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
            <div className="sm:col-span-2">
              <p className="mb-2 text-xs text-gray-500">Daily hours are optional. Leave both empty to show all day.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Daily from">
                  <input type="time" value={form.dailyStart} onChange={(event) => setForm({ ...form, dailyStart: event.target.value })} className={inputClass} />
                </Field>
                <Field label="Daily until">
                  <input type="time" value={form.dailyEnd} onChange={(event) => setForm({ ...form, dailyEnd: event.target.value })} className={inputClass} />
                </Field>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2">
              <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
              Active
            </label>
            <div className="sm:col-span-2">
              <QualificationBuilder
                query={qualification}
                onChange={setQualification}
                includeUserId
                hint="Service location, user id, new user, and order count. Empty means everyone."
              />
            </div>
            {formError ? <p className="text-sm text-red-600 sm:col-span-2">{formError}</p> : null}
            <div className="sm:col-span-2">
              <button type="submit" disabled={saving} className="rounded-lg bg-[#5F22D9] px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Create popup'}
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-medium text-gray-700">
      {label}
      <div className="mt-1">{children}</div>
      {hint ? <p className="mt-1 font-normal text-gray-500">{hint}</p> : null}
    </label>
  );
}
