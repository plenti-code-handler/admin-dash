import type { QualificationGroup } from '@/types/coupon';

export type BannerKindId = 'popup' | 'carousel' | 'hero';

export type BannerKind = {
  id: BannerKindId;
  label: string;
  description: string;
  available: boolean;
};

export const BANNER_KINDS: BannerKind[] = [
  {
    id: 'popup',
    label: 'Popup',
    description: 'A bottom sheet shown when the app opens.',
    available: true,
  },
  {
    id: 'carousel',
    label: 'Carousel',
    description: 'Slides on the home screen.',
    available: false,
  },
  {
    id: 'hero',
    label: 'Hero',
    description: 'A large placement at the top of a screen.',
    available: false,
  },
];

export type PopupBannerCampaign = {
  id: string;
  name: string;
  image_url: string | null;
  image_key: string | null;
  cta_label: string | null;
  cta_link: string | null;
  qualification: QualificationGroup | null;
  max_impressions: number | null;
  starts_at: number | null;
  ends_at: number | null;
  daily_start_minute: number | null;
  daily_end_minute: number | null;
  priority: number;
  is_active: boolean;
  created_by_name: string | null;
  created_at: number;
  updated_at: number;
};

export type PopupBannerPayload = {
  name: string;
  cta_label: string | null;
  cta_link: string | null;
  qualification: QualificationGroup | null;
  max_impressions: number | null;
  starts_at: number | null;
  ends_at: number | null;
  daily_start_minute: number | null;
  daily_end_minute: number | null;
  priority: number;
  is_active: boolean;
};
