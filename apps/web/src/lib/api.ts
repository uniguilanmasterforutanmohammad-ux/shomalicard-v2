export type BusinessStatus = "PENDING" | "ACTIVE" | "REJECTED" | "SUSPENDED";

export type BusinessAdminPermission =
  | "BUSINESS_EDIT"
  | "POSTS_MANAGE"
  | "POSTS_MODERATE"
  | "BOOSTS_MANAGE"
  | "BANNER_ADS_MANAGE"
  | "SUBSCRIPTION_MANAGE"
  | "TUITION_MANAGE"
  | "ADMINS_MANAGE";

export type BusinessAdminStatus = "PENDING" | "ACTIVE" | "REVOKED";

export interface BusinessAccess {
  isOwner: boolean;
  permissions: BusinessAdminPermission[];
}

export interface BusinessAdminData {
  id: string;
  phone: string;
  nationalId: string;
  permissions: BusinessAdminPermission[];
  status: BusinessAdminStatus;
  verifiedAt?: string | null;
  lastAccessAt?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    fullName: string;
    phone?: string | null;
    nationalId?: string | null;
    identityVerifiedAt?: string | null;
    avatarUrl?: string | null;
  } | null;
}

export interface BusinessAdminsResponse {
  business: { id: string; name: string; slug: string };
  isOwner: boolean;
  items: BusinessAdminData[];
}

export type BusinessPostStatus =
  | "DRAFT"
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "ARCHIVED";

export type BusinessPostCommentStatus = "VISIBLE" | "HIDDEN";

export interface BusinessPostBusinessSummary {
  id: string;
  slug: string;
  publicCode?: string | null;
  name: string;
  logoUrl?: string | null;
  isVerified: boolean;
  followerCount: number;
}

export interface BusinessPostAuthor {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
}

export interface BusinessPostData {
  id: string;
  businessId: string;
  content: string;
  images: string[];
  status: BusinessPostStatus;
  publishedAt?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  business: BusinessPostBusinessSummary;
  author: BusinessPostAuthor;
  isLiked?: boolean;
  isBookmarked?: boolean;
  isFollowingBusiness?: boolean;
}

export interface BusinessPostCommentData {
  id: string;
  body: string;
  status?: BusinessPostCommentStatus;
  createdAt: string;
  user: { id: string; fullName: string; avatarUrl?: string | null };
}

export interface BusinessPostCommentModerationData {
  id: string;
  postId: string;
  body: string;
  status: BusinessPostCommentStatus;
  createdAt: string;
  user: { id: string; fullName: string; avatarUrl?: string | null };
  post: { id: string; content: string };
}

export interface BusinessPostCommentsResponse {
  items: BusinessPostCommentModerationData[];
  total: number;
  page: number;
  pageSize: number;
}

export interface FeedPostsResponse {
  items: BusinessPostData[];
  total: number;
  page: number;
  pageSize: number;
}

export interface BusinessPostsManageResponse {
  items: BusinessPostData[];
  total: number;
  page: number;
  pageSize: number;
  postingEnabled: boolean;
  autoApprove: boolean;
  maxImages: number;
  maxContentLength: number;
  allowImages: boolean;
  access: BusinessAccess;
}

export interface BusinessPostSettings {
  id: string;
  isEnabled: boolean;
  autoApprove: boolean;
  allowImages: boolean;
  maxImages: number;
  maxImageSizeKb: number;
  maxContentLength: number;
  allowComments: boolean;
  allowShares: boolean;
  updatedAt: string;
}

export interface AdminPostStats {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
  comments: number;
}

export interface AdminPostCommentData {
  id: string;
  postId: string;
  body: string;
  status: BusinessPostCommentStatus;
  createdAt: string;
  user: { id: string; fullName: string; phone?: string | null };
  post: {
    id: string;
    content: string;
    business: { id: string; name: string; slug: string };
  };
}

export interface SocialLinks {
  instagram?: string;
  telegram?: string;
  whatsapp?: string;
  linkedin?: string;
  youtube?: string;
  aparat?: string;
  eitaa?: string;
  bale?: string;
  website?: string;
}

export interface BusinessCardData {
  id: string;
  slug: string;
  publicCode?: string | null;
  name: string;
  managerName?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  phone?: string | null;
  phones?: string[] | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  requestedCityName?: string | null;
  requestedCategoryName?: string | null;
  status: BusinessStatus;
  isVerified: boolean;
  licenseVerifiedAt?: string | null;
  ratingAverage?: number;
  reviewCount?: number;
  isSaved?: boolean;
  isLiked?: boolean;
  boost?: BusinessBoostInfo | null;
  adPlacement?: "top" | "in-list" | "house" | "banner" | null;
  houseAd?: HouseAdData | null;
  bannerAd?: PublicBannerAdData | null;
  access?: BusinessAccess;
  createdAt?: string;
  category?: { id: string; name: string; slug: string; icon?: string | null } | null;
  city?: { id: string; name: string; slug: string } | null;
}

export interface HomeSectionData {
  key: string;
  title: string;
  subtitle: string | null;
  displayCount: number;
  sortOrder: number;
  city: { id: string; name: string; slug: string } | null;
  category: { id: string; name: string; slug: string } | null;
  items: BusinessCardData[];
}

export interface AdminHomeSectionData {
  key: string;
  title: string;
  subtitle: string | null;
  isActive: boolean;
  displayCount: number;
  sortOrder: number;
  kind: "latest" | "featured" | "exclusive" | "boost";
  boostSlug: string | null;
  packageId: string | null;
  durationDays: number | null;
  price: number | null;
  updatedAt: string;
}

export interface HouseAdData {
  id: string;
  kind: "boost" | "subscription" | "combined";
  badge: string;
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
  icon: "boost" | "subscription" | "combined";
}

export interface BusinessBoostInfo {
  id: string;
  slug: string;
  label: string;
  expiresAt: string | null;
  icon?: string;
  placement?: string;
}

export type BannerAdStatus =
  | "DRAFT"
  | "PAID"
  | "PENDING_REVIEW"
  | "ACTIVE"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELED";

export interface PublicBannerAdData {
  id: string;
  title: string;
  html: string;
  targetUrl: string | null;
  ctaLabel: string | null;
}

export interface BannerAdData {
  id: string;
  businessId: string;
  promptTemplateId: string | null;
  title: string;
  topic: string | null;
  slogan: string | null;
  ctaLabel: string | null;
  targetUrl: string | null;
  html: string;
  aiModel: string | null;
  primaryColor: string;
  secondaryColor: string;
  cityId: string | null;
  categoryId: string | null;
  status: BannerAdStatus;
  price: number;
  durationDays: number;
  estimatedPromptTokens: number | null;
  estimatedCompletionTokens: number | null;
  estimatedCostUsd: number | null;
  estimatedCostToman: number | null;
  usdRateToman: number | null;
  promptPriceUsd: number | null;
  completionPriceUsd: number | null;
  actualPromptTokens: number | null;
  actualCompletionTokens: number | null;
  actualCostUsd: number | null;
  actualCostToman: number | null;
  generationError: string | null;
  paymentMethod: string;
  paymentReference: string | null;
  paidAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  refundedAt: string | null;
  startedAt: string | null;
  expiresAt: string | null;
  impressionCount: number;
  clickCount: number;
  createdAt: string;
  updatedAt: string;
  city: { id: string; name: string; slug: string } | null;
  category: { id: string; name: string; slug: string } | null;
}

export interface BannerAdSettingsData {
  id: string;
  isEnabled: boolean;
  price: number;
  durationDays: number;
  insertEvery: number;
  usdRateToman: number | null;
  usdRateUpdatedAt: string | null;
  pricingUpdatedAt: string | null;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface BannerPromptTemplateData {
  id: string;
  title: string;
  description: string | null;
  promptTemplate: string;
  sampleImageUrl: string | null;
  defaultPrimaryColor: string;
  defaultSecondaryColor: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AiModelData {
  id: string;
  provider: string;
  modelId: string;
  displayName: string;
  baseUrl: string | null;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BannerAdWorkspaceData {
  business: {
    id: string;
    name: string;
    description: string | null;
    logoUrl: string | null;
    phone: string | null;
    address: string | null;
    website: string | null;
    cityId: string | null;
    categoryId: string | null;
    city: { id: string; name: string; slug: string } | null;
    category: { id: string; name: string; slug: string } | null;
  };
  settings: BannerAdSettingsData;
  prompts: BannerPromptTemplateData[];
  ads: BannerAdData[];
  ai: {
    available: boolean;
    model: { modelId: string; displayName: string } | null;
  };
}

export interface BannerAdQuoteData {
  price: number;
  minPrice: number;
  estimatedCostToman: number;
  estimatedCostUsd: number;
  estimatedPromptTokens: number;
  estimatedCompletionTokens: number;
  usdRateToman: number;
  usdRateRial: number;
  usdRateSource: "TGJU" | "DB_FALLBACK";
  usdRateFetchedAt: string;
  promptPriceUsd: number;
  completionPriceUsd: number;
  durationDays: number;
  insertEvery: number;
  aiAvailable: boolean;
  model: { modelId: string; displayName: string } | null;
}

export interface BannerPricingPreviewData {
  settings: BannerAdSettingsData;
  model: { modelId: string; displayName: string };
  estimate: {
    promptTokens: number;
    completionTokens: number;
    costUsd: number;
    costToman: number;
    minPrice: number;
    finalPrice: number;
    usdRate: {
      rateToman: number;
      rateRial: number;
      source: "TGJU" | "DB_FALLBACK";
      fetchedAt: string;
      cached: boolean;
    };
    modelPricing: {
      modelId: string;
      promptPriceUsd: number;
      completionPriceUsd: number;
      requestPriceUsd: number;
      imagePriceUsd: number;
      webSearchPriceUsd: number;
      internalReasoningPriceUsd: number;
      inputCacheReadPriceUsd: number;
      inputCacheWritePriceUsd: number;
    };
  };
}

export interface BannerAdPayResponse {
  mode: "free" | "wallet" | "gateway";
  paymentUrl: string | null;
  ad?: BannerAdData;
  payment?: {
    id: string;
    reference: string;
    invoiceNumber: string;
    amount: number;
  };
}

export interface AdminBannerAdData extends BannerAdData {
  user: {
    id: string;
    fullName: string;
    phone: string | null;
    email: string | null;
  };
  business: {
    id: string;
    name: string;
    slug: string;
    publicCode: string | null;
    owner: {
      id: string;
      fullName: string;
      phone: string | null;
    };
  };
  promptTemplate: { id: string; title: string } | null;
}

export interface AdminBannerAdsResponse {
  items: AdminBannerAdData[];
  total: number;
  page: number;
  pageSize: number;
  stats: {
    pendingReview: number;
    paid: number;
    active: number;
    impressions: number;
    clicks: number;
    ctr: number;
  };
}

export interface BusinessDetailData extends BusinessCardData {
  socialLinks?: SocialLinks | null;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  updatedAt?: string;
  owner?: { id: string; fullName: string; phone?: string | null } | null;
}

export interface BusinessDashboardData extends BusinessDetailData {
  viewCount?: number;
  stats: {
    likes: number;
    reviews: number;
    ratingAverage: number;
    views: number;
    viewsLast30Days: number;
    clicks: number;
    clicksLast30Days: number;
  };
  rank: {
    businesses: number;
    cards: number;
    total: number;
  };
  subscription: BusinessDashboardSubscription | null;
  activeBoosts: BusinessActiveBoostData[];
}

export interface BusinessDashboardSubscription {
  id: string;
  status: string;
  planCode: string;
  hourlyRate?: number | null;
  startedAt: string;
  expiresAt: string | null;
  remainingDays: number | null;
  needsRenewal: boolean;
  isFree: boolean;
  isHourly: boolean;
  limitations: string[];
  package: {
    id: string;
    slug: string;
    name: string;
    price: number;
    durationDays: number;
    isDefault?: boolean;
    features?: string[] | null;
    payPerUseEnabled?: boolean;
    payPerUseMarkupPercent?: number;
    postingEnabled?: boolean;
  };
}

export interface BusinessActiveBoostData {
  id: string;
  status: string;
  paymentMethod: string;
  amount: number;
  startedAt: string;
  expiresAt: string | null;
  remainingDays?: number | null;
  report?: BoostReportData | null;
  package: {
    id: string;
    slug: string;
    name: string;
    price: number;
    durationDays: number;
    isOneTime?: boolean;
  };
}

export interface BoostReportData {
  views: number;
  clicks: number;
  baselineViews: number;
  increasePercent: number | null;
  clickRate: number | null;
  periodStart: string;
  periodEnd: string;
}

export interface BoostPackageData {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  price: number;
  durationDays: number;
  isOneTime?: boolean;
  maxSlots?: number;
  insertEvery?: number;
  features?: string[] | null;
  rules?: string[] | null;
  isActive?: boolean;
  sortOrder?: number;
}

export interface BusinessBoostsResponse {
  packages: BoostPackageData[];
  activeBoosts: BusinessActiveBoostData[];
  history: BusinessActiveBoostData[];
}

export interface BoostPurchaseResponse {
  mode: "gateway" | "wallet" | "free" | "confirmation";
  paymentUrl: string | null;
  boost?: BusinessActiveBoostData;
  payment?: { id: string; invoiceNumber: string; amount: number };
  requiresConfirmation?: boolean;
  scheduledStartAt?: string | null;
  scheduledEndAt?: string | null;
  message?: string;
}

export interface BoostQuoteResponse {
  requiresConfirmation: boolean;
  queued: boolean;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  maxSlots: number | null;
  activeSlots: number | null;
}

export interface AdminBoostPackageData extends BoostPackageData {
  isActive: boolean;
  sortOrder: number;
  boostCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminBoostHistoryItem extends BusinessActiveBoostData {
  createdAt: string;
  business: {
    id: string;
    name: string;
    slug: string;
    publicCode?: string | null;
    city?: { name: string } | null;
    category?: { name: string } | null;
    owner?: { id: string; fullName: string; phone?: string | null } | null;
  };
  user: { id: string; fullName: string; phone?: string | null };
}

export type BusinessReportStatus = "OPEN" | "RESOLVED" | "DISMISSED";

export interface AdminBusinessReportData {
  id: string;
  reason: string;
  details?: string | null;
  status: BusinessReportStatus;
  createdAt: string;
  resolvedAt?: string | null;
  business: {
    id: string;
    name: string;
    slug: string;
    publicCode?: string | null;
    logoUrl?: string | null;
  };
  user: {
    id: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  };
}

export interface ReviewData {
  id: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
  };
}

export interface BusinessReviewsData {
  items: ReviewData[];
  average: number;
  count: number;
}

export type ApprovalType = "business" | "report" | "banner" | "review" | "post";
export type ApprovalAction = "approve" | "reject";
export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ApprovalCounts {
  all: number;
  business: number;
  report: number;
  banner: number;
  review: number;
  post: number;
}

export interface ApprovalBusinessItem {
  id: string;
  type: "business";
  slug: string;
  publicCode?: string | null;
  name: string;
  managerName?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  phone?: string | null;
  phones?: string[] | null;
  address?: string | null;
  status: BusinessStatus;
  isVerified: boolean;
  licenseVerifiedAt?: string | null;
  socialLinks?: SocialLinks | null;
  createdAt: string;
  city?: { id: string; name: string; slug: string } | null;
  category?: {
    id: string;
    name: string;
    slug: string;
    icon?: string | null;
  } | null;
  owner?: { id: string; fullName: string; phone?: string | null } | null;
}

export interface ApprovalReportItem {
  id: string;
  type: "report";
  reason: string;
  details?: string | null;
  status: BusinessReportStatus;
  createdAt: string;
  business: {
    id: string;
    name: string;
    slug: string;
    publicCode?: string | null;
    logoUrl?: string | null;
  };
  user: {
    id: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  };
}

export interface ApprovalBannerItem {
  id: string;
  type: "banner";
  title: string;
  topic?: string | null;
  slogan?: string | null;
  ctaLabel?: string | null;
  targetUrl?: string | null;
  html: string;
  primaryColor: string;
  secondaryColor: string;
  status: BannerAdStatus;
  price: number;
  durationDays: number;
  paymentMethod: string;
  createdAt: string;
  city?: { id: string; name: string; slug: string } | null;
  category?: { id: string; name: string; slug: string } | null;
  user: {
    id: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  };
  business: {
    id: string;
    name: string;
    slug: string;
    publicCode?: string | null;
    owner?: { id: string; fullName: string; phone?: string | null } | null;
  };
}

export interface ApprovalReviewItem {
  id: string;
  type: "review";
  rating: number;
  comment?: string | null;
  status: ReviewStatus;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    phone?: string | null;
    avatarUrl?: string | null;
  };
  business: {
    id: string;
    name: string;
    slug: string;
    publicCode?: string | null;
    logoUrl?: string | null;
  };
}

export interface ApprovalPostItem {
  id: string;
  type: "post";
  content: string;
  images: string[];
  status: BusinessPostStatus;
  createdAt: string;
  business: {
    id: string;
    name: string;
    slug: string;
    publicCode?: string | null;
    logoUrl?: string | null;
  };
  createdBy: {
    id: string;
    fullName: string;
    phone?: string | null;
    avatarUrl?: string | null;
  };
}

export type ApprovalItem =
  | ApprovalBusinessItem
  | ApprovalReportItem
  | ApprovalBannerItem
  | ApprovalReviewItem
  | ApprovalPostItem;

export interface AdminApprovalsResponse {
  items: ApprovalItem[];
  total: number;
  page: number;
  pageSize: number;
  counts: ApprovalCounts;
}

export interface ManagementPackageData {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  price: number;
  durationDays: number;
  features?: string[] | null;
  active: boolean;
  subscription?: {
    id: string;
    status: string;
    startedAt: string;
    expiresAt: string | null;
    active: boolean;
  } | null;
}

export interface AdminManagementPackageData {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  price: number;
  durationDays: number;
  features?: string[] | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  subscriptionCount: number;
}

export interface AdminManagementSubscriptionData {
  id: string;
  status: string;
  startedAt: string;
  expiresAt: string | null;
  createdAt: string;
  business: {
    id: string;
    name: string;
    slug: string;
    owner: { id: string; fullName: string; phone?: string | null };
  };
  package: {
    id: string;
    slug: string;
    name: string;
    price: number;
    durationDays: number;
  };
}

export interface InquiryServiceData {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string | null;
  method: string;
  path: string;
  price: number;
  providerCost: number;
  isActive: boolean;
  sortOrder: number;
  fields: Array<{ name: string; type: string; required: boolean }>;
}

export interface InquiryProviderData {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  baseUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  tokenConfigured: boolean;
  serviceCount: number;
  services: InquiryServiceData[];
}

export type InquiryMode = "live" | "simulate";
export type InquiryType = "IDENTITY" | "SHAHKAR" | "CARD" | "LICENSE";
export type InquiryRequestStatus =
  | "PENDING"
  | "PAID"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED";

export interface MyInquiryUser {
  id: string;
  phone: string | null;
  email: string | null;
  nationalId: string | null;
  fullName: string;
  firstName: string | null;
  lastName: string | null;
  birthDate: string | null;
  identityVerifiedAt: string | null;
  licenseVerifiedAt: string | null;
  licenseTrackingCode: string | null;
  role: string;
  status: string;
}

export interface VerifiedContactData {
  id: string;
  phone: string;
  nationalId: string;
  verifiedAt: string;
  createdAt: string;
}

export interface VerifiedBankAccountData {
  id: string;
  cardNumber: string;
  iban: string | null;
  bankName: string | null;
  accountHolder: string | null;
  nationalId: string;
  verifiedAt: string;
  createdAt: string;
}

export interface InquiryRequestData {
  id: string;
  type: InquiryType;
  serviceSlug: string;
  nationalId: string | null;
  input: Record<string, unknown>;
  price: number;
  status: InquiryRequestStatus;
  message: string | null;
  errorCode: string | null;
  executedAt: string | null;
  createdAt: string;
}

export interface MyInquiriesOverview {
  identityVerified: boolean;
  licenseVerified: boolean;
  user: MyInquiryUser;
  contacts: VerifiedContactData[];
  bankAccounts: VerifiedBankAccountData[];
  pending: InquiryRequestData[];
  recent: InquiryRequestData[];
  prices: { identity: number; shahkar: number; card: number; license: number };
  sections: InquirySectionData[];
  mode: InquiryMode;
}

export interface InquirySectionServiceData {
  id?: string;
  slug: string;
  name: string;
  provider?: string | null;
}

export interface InquirySectionData {
  key: string;
  name: string;
  services: InquirySectionServiceData[];
}

export interface InquiryOrderData {
  id: string;
  amount: number;
  status: string;
  gateway: string;
  reference: string;
  invoiceNumber: string;
  paidAt: string | null;
  createdAt: string;
  requests: Array<{
    id: string;
    type: InquiryType;
    status: string;
    price: number;
    message: string | null;
  }>;
}

export interface InquiryInvoiceData {
  id: string;
  amount: number;
  status: string;
  gateway: string;
  reference: string;
  invoiceNumber: string;
  paidAt: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    phone: string | null;
    nationalId: string | null;
    email: string | null;
  };
  requests: InquiryRequestData[];
}

export interface InquiryOrderSummary {
  id: string;
  amount: number;
  status: string;
  invoiceNumber: string;
  reference: string;
}

export type PayInquiriesResponse =
  | {
      mode: "gateway";
      paymentUrl: string;
      order: InquiryOrderSummary;
    }
  | {
      mode: "free" | "wallet";
      order: InquiryOrderSummary;
      results: Array<{
        id: string;
        type: InquiryType;
        status: string;
        message: string;
      }>;
      overview: MyInquiriesOverview;
      mergedUserId: string | null;
    };

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";
export type PaymentKind = "MANAGEMENT" | "STORE";

export interface PaymentData {
  id: string;
  kind: PaymentKind;
  packageId: string;
  packageName: string;
  packageSlug: string;
  durationDays: number;
  amount: number;
  status: PaymentStatus;
  gateway: string;
  reference: string;
  invoiceNumber: string;
  paidAt: string | null;
  createdAt: string;
  business?: { id: string; name: string; slug: string } | null;
}

export interface InvoiceData extends PaymentData {
  user: {
    id: string;
    fullName: string;
    phone?: string | null;
    nationalId?: string | null;
    email?: string | null;
  };
}

export type ManagementPurchaseResponse =
  | {
      mode: "gateway";
      paymentUrl: string;
      payment: PaymentData;
    }
  | {
      mode: "free";
      paymentUrl: null;
      payment: PaymentData;
      subscription: {
        id: string;
        status: string;
        startedAt: string;
        expiresAt: string | null;
      } | null;
      package: {
        id: string;
        slug: string;
        name: string;
        price: number;
        durationDays: number;
      };
    };

export type StorePurchaseResponse =
  | {
      mode: "gateway";
      paymentUrl: string;
      payment: PaymentData;
    }
  | {
      mode: "free";
      paymentUrl: null;
      payment: PaymentData;
      subscription: StoreSubscriptionData | null;
    }
  | {
      mode: "pay-per-use";
      paymentUrl: null;
      subscription: StoreSubscriptionData | null;
      hourlyRate: number;
    };

export interface TuitionSettingData {
  id?: string;
  monthlyAmount: number;
  dueDay: number;
  description?: string | null;
}

export interface TuitionMemberData {
  id: string;
  status: "ACTIVE" | "INACTIVE";
  joinedAt: string;
  user: {
    id: string;
    fullName: string;
    nationalId: string | null;
    phone: string | null;
  };
  tuitionPayments: TuitionPaymentData[];
}

export type TuitionPaymentStatus = "PENDING" | "PAID" | "CANCELED";
export type TuitionPaymentMethod = "CARD" | "CASH" | "ONLINE";

export interface TuitionPaymentData {
  id: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  status: TuitionPaymentStatus;
  method?: TuitionPaymentMethod | null;
  paidAt?: string | null;
  note?: string | null;
  createdAt?: string;
  member?: {
    id: string;
    user: { id: string; fullName: string; nationalId: string | null; phone: string | null };
  };
}

export interface TuitionOverviewData {
  period: { year: number; month: number };
  members: number;
  paidAmount: number;
  pendingAmount: number;
  paidCount: number;
  pendingCount: number;
  recentPayments: TuitionPaymentData[];
}

export interface BankCardData {
  bankName: string;
  cardNumber: string;
  accountHolder: string;
  iban?: string | null;
}

export interface MyBusinessData {
  membership: { id: string; status: string; joinedAt: string };
  business: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string | null;
    city?: string | null;
  };
  setting?: TuitionSettingData | null;
  tuitionActive: boolean;
  lastPayment?: TuitionPaymentData | null;
}

export interface MyBusinessDetailData {
  membership: { id: string; status: string; joinedAt: string };
  business: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
  };
  setting?: TuitionSettingData | null;
  bankCard?: BankCardData | null;
  tuitionActive: boolean;
  payments: TuitionPaymentData[];
}

export interface JoinInfoData {
  business: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string | null;
    city?: string | null;
  };
  package: { name: string; description?: string | null };
  setting?: TuitionSettingData | null;
  bankCard?: string | null;
}

export interface CategoryData {
  id: string;
  slug: string;
  name: string;
  icon?: string | null;
  sortOrder?: number;
  count: number;
}

export interface CityData {
  id: string;
  slug: string;
  name: string;
  province?: string | null;
  isActive?: boolean;
  sortOrder?: number;
  _count?: { businesses: number };
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  topAds?: T[];
  hasMore?: boolean;
  adInsertEvery?: number;
}

export interface SiteAnnouncementData {
  id: string;
  message: string;
  link?: string | null;
  startsAt: string;
  expiresAt: string | null;
}

export interface PublicStats {
  users: number;
  businesses: number;
}

export interface StorePackageData {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  price: number;
  durationDays: number;
  isDefault?: boolean;
  features?: string[] | null;
  plans?: StorePlanData[];
  payPerUse?: {
    enabled: boolean;
    markupPercent: number;
    hourlyRate: number;
  };
}

export interface StorePlanData {
  code: "monthly" | "quarterly" | "semiannual" | "yearly" | "hourly";
  label: string;
  months: number;
  durationDays: number;
  discountPercent: number;
  amount: number;
}

export interface StoreSubscriptionData {
  id: string;
  status: string;
  planCode?: string;
  hourlyRate?: number | null;
  startedAt: string;
  expiresAt: string | null;
  package: {
    id: string;
    slug: string;
    name: string;
    price: number;
    durationDays: number;
    isDefault?: boolean;
  };
}

export interface StoreData {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  logoUrl?: string | null;
  phone?: string | null;
  address?: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface StoreSubscriptionResponse {
  subscription: StoreSubscriptionData | null;
  store: StoreData | null;
}

export interface StoreAccessResponse {
  hasAccess: boolean;
}

export interface BusinessSubscriptionResponse {
  subscription: StoreSubscriptionData | null;
  packages: StorePackageData[];
}

export interface ProductData {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  price: number;
  compareAtPrice?: number | null;
  sku?: string | null;
  stock: number;
  images?: string[] | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELED";

export type DeliveryMode = "SELF" | "RAHYAB";

export interface OrderItemData {
  id: string;
  productId: string | null;
  name: string;
  price: number;
  quantity: number;
}

export interface OrderData {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string | null;
  note?: string | null;
  status: OrderStatus;
  total: number;
  carrier?: string | null;
  trackingCode?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  deliveryMode: DeliveryMode;
  deliveryFee?: number | null;
  deliveryStatus?: string | null;
  deliverySyncError?: string | null;
  deliveryLastSyncAt?: string | null;
  rahyabOrderId?: string | null;
  rahyabTrackingCode?: string | null;
  rahyabCityId?: string | null;
  rahyabCityName?: string | null;
  vehicleType?: string | null;
  packageWeightKg?: number | null;
  pickupAddress?: string | null;
  pickupLat?: number | null;
  pickupLng?: number | null;
  pickupContactName?: string | null;
  pickupContactPhone?: string | null;
  dropoffLat?: number | null;
  dropoffLng?: number | null;
  courierName?: string | null;
  courierPhone?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemData[];
}

export interface DeliverySettingData {
  id: string;
  baseUrl: string;
  isEnabled: boolean;
  hasApiKey: boolean;
  hasSigningSecret: boolean;
  hasWebhookSecret: boolean;
  apiKeyHint?: string | null;
  signingSecretHint?: string | null;
  webhookSecretHint?: string | null;
  webhookUrl: string;
  ownerEmail?: string | null;
  lastVerifiedAt?: string | null;
  lastVerifyOk?: boolean | null;
  lastVerifyMessage?: string | null;
}

export interface DeliveryCityData {
  id: string;
  name: string;
  slug?: string | null;
  province?: string | null;
  centerLat?: number | null;
  centerLng?: number | null;
}

export interface DeliveryTestResult {
  ok: boolean;
  message: string;
  cities: DeliveryCityData[];
}

export interface DeliveryConnectResult {
  setting: DeliverySettingData;
  partner: {
    businessId?: string;
    alreadyProvisioned?: boolean;
    webhookRegistered?: boolean;
    rotated?: boolean;
    emailSynced?: boolean;
    adopted?: boolean;
  };
  test: DeliveryTestResult;
}

export interface DeliveryDisconnectResult {
  setting: DeliverySettingData;
  remoteRevoked: boolean;
}

export interface DeliveryQuoteData {
  price: number;
  currency: string;
  distanceMeters: number | null;
  durationSeconds: number | null;
  city: string | null;
}

export interface StoreOverviewData {
  products: number;
  activeProducts: number;
  lowStock: number;
  orders: number;
  pending: number;
  shipped: number;
  revenue: number;
  recentOrders: OrderData[];
}

export interface AdminStorePackageData {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  price: number;
  durationDays: number;
  discount3Months: number;
  discount6Months: number;
  discount12Months: number;
  payPerUseEnabled: boolean;
  payPerUseMarkupPercent: number;
  displayRestrictions?: {
    business?: string[];
    card?: string[];
    biolink?: string[];
  } | null;
  features?: string[] | null;
  postingEnabled?: boolean;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  subscriptionCount: number;
}

export interface AdminStoreSubscriptionData {
  id: string;
  status: string;
  startedAt: string;
  expiresAt: string | null;
  createdAt: string;
  user: { id: string; fullName: string; phone?: string | null };
  business: {
    id: string;
    name: string;
    slug: string;
    owner: { id: string; fullName: string; phone?: string | null };
  };
  package: {
    id: string;
    slug: string;
    name: string;
    price: number;
    durationDays: number;
  };
}

export interface AdminStoreDeliveryData {
  storeId: string;
  storeName: string;
  storeSlug: string;
  owner: { id: string; fullName: string; phone?: string | null };
  orders: number;
  rahyabOrders: number;
  hasCredentials: boolean;
  hasWebhookSecret: boolean;
  isEnabled: boolean;
  lastVerifiedAt?: string | null;
  lastVerifyOk?: boolean | null;
  lastVerifyMessage?: string | null;
}

export type WalletTransactionType =
  | "TOPUP"
  | "ADMIN_CREDIT"
  | "ADMIN_DEBIT"
  | "USAGE_CHARGE"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "REFUND"
  | "ADJUSTMENT";

export type WalletTransactionStatus =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "REVERSED";

export interface WalletData {
  id: string;
  userId: string;
  balance: number;
  currency: string;
  isActive: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface WalletTransactionData {
  id: string;
  walletId: string;
  userId: string;
  type: WalletTransactionType;
  status: WalletTransactionStatus;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reference: string;
  description?: string | null;
  gateway?: string | null;
  createdAt: string;
  completedAt?: string | null;
  user?: { id: string; fullName: string; phone?: string | null };
}

export interface WalletSettingsData {
  id: string;
  isEnabled: boolean;
  minTopup: number;
  maxTopup: number;
  maxBalance: number;
  updatedAt: string;
}

export interface WalletOverviewData {
  wallet: WalletData;
  settings: WalletSettingsData;
  transactions: WalletTransactionData[];
  identityVerified?: boolean;
  minTransfer?: number;
  effectiveActive: boolean;
}

export interface TransferRecipientData {
  fullName: string;
  nationalId: string;
  phoneMasked?: string | null;
}

export interface WalletTransferLookupData {
  found: boolean;
  recipient: TransferRecipientData;
}

export interface WalletTransferResult {
  transferId: string;
  amount: number;
  recipient: TransferRecipientData;
  senderBalanceAfter: number;
  transaction: WalletTransactionData;
}

export interface PaginatedWalletTransactions {
  items: WalletTransactionData[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminWalletRowData extends WalletData {
  user: { id: string; fullName: string; phone?: string | null; email?: string | null };
  transactionCount: number;
}

export interface AdminWalletListData {
  items: AdminWalletRowData[];
  total: number;
  page: number;
  pageSize: number;
}

export type AuditLogCategory =
  | "AUTH"
  | "USER"
  | "WALLET"
  | "PAYMENT"
  | "INQUIRY"
  | "BUSINESS"
  | "NOTIFICATION"
  | "ADMIN"
  | "REQUEST"
  | "SYSTEM";

export interface AuditLogData {
  id: string;
  createdAt: string;
  category: AuditLogCategory;
  action: string;
  summary: string;
  actorId?: string | null;
  actorRole?: string | null;
  actorLabel?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  targetLabel?: string | null;
  method?: string | null;
  path?: string | null;
  statusCode?: number | null;
  durationMs?: number | null;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: unknown;
}

export interface PaginatedAuditLogs {
  items: AuditLogData[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditLogSettingsData {
  id: string;
  retentionMonths: number;
  disabledCategories: string[];
  disabledActions: string[];
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export interface AuditLogCategoryDefinition {
  key: AuditLogCategory;
  label: string;
  description: string;
}

export interface AuditLogActionDefinition {
  key: string;
  category: AuditLogCategory;
  label: string;
  description: string;
}

export interface AuditLogCatalogData {
  categories: AuditLogCategoryDefinition[];
  actions: AuditLogActionDefinition[];
}

export interface SessionData {
  id: string;
  createdAt: string;
  lastUsedAt: string;
  ip: string | null;
  userAgent: string | null;
  isCurrent: boolean;
}

export interface PasskeyData {
  id: string;
  name: string | null;
  deviceType: string | null;
  backedUp: boolean;
  transports: string[];
  createdAt: string;
  lastUsedAt: string | null;
}

export interface TaxonomyRequestData {
  id: string;
  type: "CITY" | "CATEGORY";
  name: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  note?: string | null;
  businessId?: string | null;
  userId?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  business?: { id: string; name: string; status: string } | null;
}

export interface MapBusinessData {
  id: string;
  slug: string;
  publicCode?: string | null;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  latitude: number;
  longitude: number;
  address?: string | null;
  phone?: string | null;
  phones?: string[] | null;
  website?: string | null;
  isVerified?: boolean;
  licenseVerifiedAt?: string | null;
  ratingAverage?: number;
  reviewCount?: number;
  category?: {
    id: string;
    name: string;
    slug: string;
    icon?: string | null;
  } | null;
  city?: { id: string; name: string; slug: string } | null;
}

export interface ReverseGeocodeData {
  address: string | null;
  city: string | null;
  state: string | null;
  neighbourhood: string | null;
  municipalityZone: string | null;
  inTrafficZone: boolean;
  inOddEvenZone: boolean;
}

export interface GeocodeData {
  lat: number;
  lng: number;
}

export type PlatformAccountKind =
  | "APARAT"
  | "INSTAGRAM"
  | "TELEGRAM"
  | "WHATSAPP"
  | "EITAA"
  | "BALE"
  | "YOUTUBE"
  | "LINKEDIN"
  | "TWITTER"
  | "TIKTOK"
  | "SOCIAL"
  | "EMAIL"
  | "PHONE"
  | "WEBSITE"
  | "OTHER";

export interface PlatformAccountData {
  id: string;
  title: string;
  kind: PlatformAccountKind;
  username?: string | null;
  phone?: string | null;
  url?: string | null;
  loginUrl?: string | null;
  usernameField?: string | null;
  passwordField?: string | null;
  notes?: string | null;
  isActive: boolean;
  hasSecret: boolean;
  lastViewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  firstName?: string | null;
  lastName?: string | null;
  nationalId?: string | null;
  birthDate?: string | null;
  identityVerifiedAt?: string | null;
  licenseVerifiedAt?: string | null;
  email?: string | null;
  phone?: string | null;
  role: string;
  status?: string;
  wallet?: { balance: number; isActive: boolean } | null;
}

export interface NotificationData {
  id: string;
  eventKey?: string | null;
  title: string;
  body: string;
  link?: string | null;
  readAt?: string | null;
  archivedAt?: string | null;
  createdAt: string;
}

export interface OutboundMessageData {
  id: string;
  channel: "SMS" | "EMAIL";
  eventKey?: string | null;
  recipient: string;
  subject?: string | null;
  body: string;
  status: "PENDING" | "SENT" | "FAILED" | "SKIPPED";
  price: number;
  billingStatus: "PENDING" | "CHARGED" | "FAILED" | "SKIPPED";
  billingDueAt?: string | null;
  chargedAt?: string | null;
  invoiceNumber?: string | null;
  error?: string | null;
  sentAt?: string | null;
  createdAt: string;
  user?: {
    id: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  };
}

export interface NotificationTemplateData {
  id: string;
  name: string;
  channel: "SMS" | "EMAIL";
  subject?: string | null;
  body: string;
  bodyId?: string | null;
  variables?: string[] | null;
  isActive: boolean;
  createdAt: string;
}

export interface NotificationEventData {
  id: string;
  key: string;
  title: string;
  description?: string | null;
  category: string;
  isActive: boolean;
  templates: Array<{
    id: string;
    templateId: string;
    sortOrder: number;
    sendSms: boolean;
    sendEmail: boolean;
    template: NotificationTemplateData;
  }>;
}

export interface NotificationSettingsData {
  id: string;
  smsEnabled: boolean;
  emailEnabled: boolean;
  smsPrice: number;
  emailPrice: number;
  billingDelayMinutes: number;
  stopSmsOnNegative: boolean;
  stopEmailOnNegative: boolean;
  updatedAt: string;
}

export interface AiAdStyleData {
  key: string;
  label: string;
}

export interface AiAdResultData {
  url: string;
  prompt: string;
  style: string;
  model: string;
}

export interface SupportTicketSummaryData {
  id: string;
  subject: string;
  category: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  status: "OPEN" | "ANSWERED" | "CLOSED";
  lastMessageAt: string;
  closedAt?: string | null;
  archivedAt?: string | null;
  createdAt: string;
  messageCount: number;
  user?: {
    id: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  };
}

export interface SupportTicketDetailData {
  id: string;
  subject: string;
  category: string;
  priority: string;
  status: "OPEN" | "ANSWERED" | "CLOSED";
  lastMessageAt: string;
  closedAt?: string | null;
  archivedAt?: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  };
  messages: Array<{
    id: string;
    authorId?: string | null;
    authorRole: "USER" | "ADMIN" | "SYSTEM";
    body: string;
    createdAt: string;
  }>;
}

export interface ChatMessageData {
  id: string;
  senderId?: string | null;
  senderRole: "USER" | "ADMIN" | "SYSTEM";
  body: string;
  readAt?: string | null;
  createdAt: string;
}

export interface ChatConversationData {
  id: string;
  subject?: string | null;
  status: "OPEN" | "CLOSED";
  lastMessageAt: string;
  unreadForUser: number;
  unreadForAdmin: number;
  closedAt?: string | null;
  archivedAt?: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  };
  messages: ChatMessageData[];
}

export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: unknown;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function extractError(error: unknown): string {
  if (typeof error === "string") {
    return error;
  }
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (Array.isArray(message)) {
      return String(message[0]);
    }
    if (typeof message === "string") {
      return message;
    }
  }
  return "خطایی رخ داد، دوباره تلاش کنید";
}

const CSRF_COOKIE = "sc_csrf";
const CSRF_HEADER = "x-csrf-token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function readCookie(name: string): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const prefix = `${name}=`;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  if (!match) {
    return null;
  }
  try {
    return decodeURIComponent(match.slice(prefix.length));
  } catch {
    return match.slice(prefix.length);
  }
}

async function ensureCsrfToken(): Promise<string | null> {
  const existing = readCookie(CSRF_COOKIE);
  if (existing) {
    return existing;
  }
  try {
    const response = await fetch("/api/auth/csrf", {
      method: "GET",
      credentials: "include",
    });
    if (response.ok) {
      const json = (await response.json()) as ApiEnvelope<{ token: string }>;
      return json.data?.token ?? readCookie(CSRF_COOKIE);
    }
  } catch {
    // Ignore; the request below will surface the failure.
  }
  return readCookie(CSRF_COOKIE);
}

export function readAuthUser(): AuthUser | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem("authUser");
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function saveAuthUser(user: AuthUser): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem("authUser", JSON.stringify(user));
  }
}

export function clearSession(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem("authUser");
  }
}

let refreshInFlight: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function performRefresh(): Promise<boolean> {
  const csrf = await ensureCsrfToken();
  const headers: Record<string, string> = {};
  if (csrf) {
    headers[CSRF_HEADER] = csrf;
  }
  try {
    const response = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers,
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function logout(): Promise<void> {
  const csrf = await ensureCsrfToken();
  const headers: Record<string, string> = {};
  if (csrf) {
    headers[CSRF_HEADER] = csrf;
  }
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers,
    });
  } catch {
    // Clearing the local session below is enough for the client.
  }
  clearSession();
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const headers = new Headers(options.headers);
  if (
    typeof options.body === "string" &&
    options.body.length > 0 &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  if (!SAFE_METHODS.has(method)) {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      headers.set(CSRF_HEADER, csrf);
    }
  }

  let response = await fetch(`/api${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  if (response.status === 401 && !path.startsWith("/auth/")) {
    const refreshed = await refreshSession();
    if (refreshed) {
      const retryHeaders = new Headers(headers);
      const csrf = readCookie(CSRF_COOKIE);
      if (csrf && !SAFE_METHODS.has(method)) {
        retryHeaders.set(CSRF_HEADER, csrf);
      }
      response = await fetch(`/api${path}`, {
        ...options,
        method,
        headers: retryHeaders,
        credentials: "include",
      });
    }
  }

  const text = await response.text();
  let json: ApiEnvelope<T> | null = null;
  try {
    json = text ? (JSON.parse(text) as ApiEnvelope<T>) : null;
  } catch {
    json = null;
  }

  if (!response.ok || !json?.success) {
    throw new ApiError(
      extractError(json?.error) || `خطای سرور (${response.status})`,
      response.status,
    );
  }

  return json.data as T;
}

export function uploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let attempt = 0;
    let settled = false;

    const run = async () => {
      const csrf = await ensureCsrfToken();
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `/api${path}`, true);
      xhr.withCredentials = true;
      if (csrf) {
        xhr.setRequestHeader(CSRF_HEADER, csrf);
      }
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onerror = () => {
        if (settled) return;
        settled = true;
        reject(new ApiError("خطا در ارتباط با سرور", 0));
      };
      xhr.onload = async () => {
        if (settled) return;
        let json: ApiEnvelope<T> | null = null;
        try {
          json = xhr.responseText
            ? (JSON.parse(xhr.responseText) as ApiEnvelope<T>)
            : null;
        } catch {
          json = null;
        }
        if (
          xhr.status === 401 &&
          attempt === 0 &&
          !path.startsWith("/auth/")
        ) {
          attempt += 1;
          const refreshed = await refreshSession();
          if (refreshed) {
            void run();
            return;
          }
        }
        if (xhr.status < 200 || xhr.status >= 300 || !json?.success) {
          settled = true;
          reject(
            new ApiError(
              extractError(json?.error) || `خطای سرور (${xhr.status})`,
              xhr.status,
            ),
          );
          return;
        }
        settled = true;
        resolve(json.data as T);
      };
      xhr.send(formData);
    };

    void run();
  });
}
