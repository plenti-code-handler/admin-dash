import axiosClient, { axiosFormClient } from '../../AxiosClient';
import { buildApiUrl } from '@/config';
import type { BannerPlacement, PlacementBanner, PlacementBannerPayload } from '@/types/banner';

function bannerPath(placement: BannerPlacement) {
  return placement === 'hero' ? '/v1/superuser/hero-banner' : '/v1/superuser/carousel-banner';
}

export async function searchPlacementBanners(
  placement: BannerPlacement,
  params: {
    search_query?: string;
    is_active?: boolean;
    skip?: number;
    limit?: number;
  }
): Promise<PlacementBanner[]> {
  const query: Record<string, string | number | boolean> = {
    skip: params.skip ?? 0,
    limit: params.limit ?? 50,
  };
  if (params.search_query) query.search_query = params.search_query;
  if (params.is_active !== undefined) query.is_active = params.is_active;
  const response = await axiosClient.get<PlacementBanner[]>(
    buildApiUrl(`${bannerPath(placement)}/search`, query)
  );
  return response.data;
}

export async function createPlacementBanner(
  placement: BannerPlacement,
  payload: PlacementBannerPayload,
  file: File | null
) {
  const form = new FormData();
  form.append('data', JSON.stringify(payload));
  if (file) form.append('file', file);
  const response = await axiosFormClient.post<PlacementBanner>(
    buildApiUrl(`${bannerPath(placement)}/create`),
    form
  );
  return response.data;
}

export async function editPlacementBanner(
  placement: BannerPlacement,
  bannerId: string,
  payload: Partial<PlacementBannerPayload>,
  file: File | null
) {
  const form = new FormData();
  form.append('data', JSON.stringify(payload));
  if (file) form.append('file', file);
  const response = await axiosFormClient.patch<PlacementBanner>(
    buildApiUrl(`${bannerPath(placement)}/${bannerId}`),
    form
  );
  return response.data;
}

export async function publishPlacementBanner(placement: BannerPlacement, bannerId: string) {
  const response = await axiosClient.post<PlacementBanner>(
    buildApiUrl(`${bannerPath(placement)}/${bannerId}/publish`)
  );
  return response.data;
}

export async function deactivatePlacementBanner(placement: BannerPlacement, bannerId: string) {
  const response = await axiosClient.post<PlacementBanner>(
    buildApiUrl(`${bannerPath(placement)}/${bannerId}/deactivate`)
  );
  return response.data;
}
