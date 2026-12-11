import axiosClient, { axiosFormClient } from '../../AxiosClient';
import { buildApiUrl } from '@/config';
import type { PopupBannerCampaign, PopupBannerPayload } from '@/types/banner';

export async function searchPopupBanners(params: {
  search_query?: string;
  is_active?: boolean;
  skip?: number;
  limit?: number;
}): Promise<PopupBannerCampaign[]> {
  const query: Record<string, string | number | boolean> = {
    skip: params.skip ?? 0,
    limit: params.limit ?? 50,
  };
  if (params.search_query) query.search_query = params.search_query;
  if (params.is_active !== undefined) query.is_active = params.is_active;
  const response = await axiosClient.get<PopupBannerCampaign[]>(
    buildApiUrl('/v1/superuser/popup-banner/search', query)
  );
  return response.data;
}

export async function createPopupBanner(payload: PopupBannerPayload, file: File | null) {
  const form = new FormData();
  form.append('data', JSON.stringify(payload));
  if (file) form.append('file', file);
  const response = await axiosFormClient.post<PopupBannerCampaign>(
    buildApiUrl('/v1/superuser/popup-banner/create'),
    form
  );
  return response.data;
}

export async function editPopupBanner(
  campaignId: string,
  payload: Partial<PopupBannerPayload>,
  file: File | null
) {
  const form = new FormData();
  form.append('data', JSON.stringify(payload));
  if (file) form.append('file', file);
  const response = await axiosFormClient.patch<PopupBannerCampaign>(
    buildApiUrl(`/v1/superuser/popup-banner/${campaignId}`),
    form
  );
  return response.data;
}

export async function publishPopupBanner(campaignId: string) {
  const response = await axiosClient.post<PopupBannerCampaign>(
    buildApiUrl(`/v1/superuser/popup-banner/${campaignId}/publish`)
  );
  return response.data;
}

export async function notifyPopupBanner(campaignId: string) {
  const response = await axiosClient.post<{ campaign_id: string }>(
    buildApiUrl(`/v1/superuser/popup-banner/${campaignId}/notify`)
  );
  return response.data;
}

export async function deactivatePopupBanner(campaignId: string) {
  const response = await axiosClient.post<PopupBannerCampaign>(
    buildApiUrl(`/v1/superuser/popup-banner/${campaignId}/deactivate`)
  );
  return response.data;
}
