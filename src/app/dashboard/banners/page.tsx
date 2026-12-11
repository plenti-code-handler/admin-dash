'use client';

import { useState } from 'react';
import PopupBannersPanel from '@/components/banners/PopupBannersPanel';
import { BANNER_KINDS, type BannerKindId } from '@/types/banner';

export default function BannersPage() {
  const [kind, setKind] = useState<BannerKindId>('popup');
  const selected = BANNER_KINDS.find((item) => item.id === kind) ?? BANNER_KINDS[0];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <header>
        <h1 className="text-lg font-semibold tracking-tight text-gray-900 sm:text-xl">Banners</h1>
        <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">
          Popup banners are live. Carousel and hero banners will use this same section.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {BANNER_KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={!item.available}
            onClick={() => item.available && setKind(item.id)}
            className={`rounded-full px-3 py-1.5 text-sm ${
              selected.id === item.id
                ? 'bg-[#5F22D9] text-white'
                : 'bg-white text-gray-700 ring-1 ring-gray-200'
            } disabled:cursor-not-allowed disabled:text-gray-400`}
          >
            {item.label}
            {item.available ? '' : ' · soon'}
          </button>
        ))}
      </div>

      {selected.id === 'popup' ? <PopupBannersPanel /> : null}
    </div>
  );
}
