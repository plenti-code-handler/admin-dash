'use client';

import { useState } from 'react';
import PlacementBannersPanel from '@/components/banners/PlacementBannersPanel';
import PopupBannersPanel from '@/components/banners/PopupBannersPanel';
import { BANNER_KINDS, type BannerKindId } from '@/types/banner';

export default function BannersPage() {
  const [kind, setKind] = useState<BannerKindId>('hero');
  const selected = BANNER_KINDS.find((item) => item.id === kind) ?? BANNER_KINDS[0];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5">
      <header className="flex flex-col gap-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5F22D9]">Campaigns</p>
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Banners</h1>
        <p className="max-w-2xl text-sm text-gray-500">
          Choose a placement, then pick a banner from the library to edit it.
        </p>
      </header>

      <div className="grid gap-2 sm:grid-cols-3">
        {BANNER_KINDS.map((item) => {
          const active = selected.id === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={!item.available}
              onClick={() => item.available && setKind(item.id)}
              className={`rounded-2xl border px-4 py-3 text-left transition duration-200 ${
                active
                  ? 'border-[#5F22D9] bg-white shadow-sm shadow-[#5F22D9]/10'
                  : 'border-gray-200 bg-white/70 hover:border-gray-300 hover:bg-white'
              } disabled:cursor-not-allowed disabled:bg-gray-50 disabled:hover:border-gray-200`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className={`text-sm font-semibold ${active ? 'text-gray-900' : 'text-gray-700'}`}>
                  {item.label}
                </span>
                {item.available ? (
                  active ? <span className="rounded-full bg-[#5F22D9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Open</span> : null
                ) : (
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Soon</span>
                )}
              </span>
              <span className="mt-1 block text-xs leading-5 text-gray-500">{item.description}</span>
            </button>
          );
        })}
      </div>

      <div key={selected.id} className="banner-swap">
        {selected.id === 'popup' ? <PopupBannersPanel /> : null}
        {selected.id === 'hero' ? <PlacementBannersPanel placement="hero" /> : null}
        {selected.id === 'carousel' ? <PlacementBannersPanel placement="carousel" /> : null}
      </div>
    </div>
  );
}
