export const routes = {
  home: "/",
  /** The landing for creators; the same page as home, on the other audience. */
  creators: "/creators",
  dashboard: "/dashboard",
  dashboardSignIn: "/dashboard/sign-in",
  /** NASA staff open a brand here with a single-use code in the URL fragment. */
  dashboardLoginLink: "/dashboard/login-link",
  dashboardCampaign: "/dashboard/campaigns/:campaignId",
  dashboardPhase: "/dashboard/campaigns/:campaignId/phases/:seq",
  /** The brand's creators, with HeyMoon: the matched ones, asked about in words. */
  dashboardCreators: "/dashboard/creators",
  dashboardAds: "/dashboard/ads",
  dashboardPerformance: "/dashboard/performance",
  dashboardShopify: "/dashboard/shopify",
  dashboardSettings: "/dashboard/settings",
  dashboardSettingsBrand: "/dashboard/settings/brand",
  dashboardSettingsBilling: "/dashboard/settings/billing",
  dashboardSettingsAccount: "/dashboard/settings/account",
  dashboardSettingsStore: "/dashboard/settings/store",
  dashboardSettingsTeam: "/dashboard/settings/team",
  results: "/results",
  /** Where Mamo returns the brand after checkout (gateway MOON_MAMO_WEB_*_RETURN_URL). */
  paymentSuccess: "/payment-success",
  paymentFailure: "/payment-failure",
} as const;

/** Links into the dashboard's parameterised routes. */
export const hrefs = {
  dashboardCampaign: (campaignId: string) =>
    `/dashboard/campaigns/${encodeURIComponent(campaignId)}`,
  dashboardPhase: (campaignId: string, seq: number) =>
    `/dashboard/campaigns/${encodeURIComponent(campaignId)}/phases/${seq}`,
  /** A campaign tab other than Phases (the campaign's own URL). */
  dashboardCampaignTab: (campaignId: string, tab: DashboardCampaignTab) =>
    `/dashboard/campaigns/${encodeURIComponent(campaignId)}/${tab}`,
} as const;

/** The campaign tabs after Phases, each its own route under the campaign. */
export const dashboardCampaignTabs = [
  "ads",
  "creators",
  "needs-you",
  "activity",
  "codes",
  "orders",
] as const;
export type DashboardCampaignTab = (typeof dashboardCampaignTabs)[number];
