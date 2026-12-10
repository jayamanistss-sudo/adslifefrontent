export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  city?: string;
  lat?: number;
  lng?: number;
  streakDays: number;
  role: 'user' | 'vendor' | 'admin';
  adminRole?: 'support' | 'moderator' | 'super' | null;
  loginCount?: number;
  emailAlerts?: boolean;
  pushEnabled?: boolean;
}

export interface Vendor {
  id: number;
  userId?: number;
  businessName: string;
  category: string;
  logoUrl?: string;
  description?: string;
  address?: string;
  lat?: number;
  lng?: number;
  city?: string;
  phone?: string;
  email?: string;
  website?: string;
  gstNumber?: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  subscriptionPlan: 'starter' | 'growth' | 'pro';
  totalFollowers: number;
}

export interface Offer {
  id: number;
  vendorId: number;
  title: string;
  description?: string;
  category?: string;
  discountPercent: number;
  originalPrice?: number;
  offerPrice?: number;
  imageUrl?: string;
  bannerUrl?: string;
  couponCode?: string;
  redeemUrl?: string;
  maxRedemptions: number;
  coinsRequired?: number;
  currentRedemptions: number;
  validFrom?: string;
  validUntil?: string;
  isFeatured: boolean;
  isActive: boolean;
  views: number;
  clicks: number;
  saves: number;
  createdAt: string;
  videoUrl?: string;
  images?: string[];
  // joined vendor fields
  businessName?: string;
  vendorLogo?: string;
  vendorCity?: string;
  vendorAddress?: string;
  vendorLat?: number;
  vendorLng?: number;
  vendorPhone?: string;
  vendorEmail?: string;
  vendorWebsite?: string;
  vendorCategory?: string;
  vendorDescription?: string;
  vendorBadgeTier?: 'none' | 'standard' | 'premium';
  /** 'web' = found on the shop's own website by AdsLife (not posted by the shop). */
  source?: 'vendor' | 'web';
  sourceUrl?: string;
  sourceCheckedAt?: string;
  /** false = an AdsLife-created listing the business hasn't claimed yet. */
  vendorClaimed?: boolean;
  distance?: number;
  score?: number;
  avgRating?: number | null;
  reviewCount?: number;
  myReview?: { rating: number; comment: string | null } | null;
  isSaved?: boolean;
}

export interface OfferReview {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  userName: string;
  userAvatar?: string | null;
  vendorReply?: string | null;
  repliedAt?: string | null;
}

export interface Badge {
  id: number;
  name: string;
  icon: string;
  description: string;
  conditionType: string;
  conditionValue: number;
  earned: boolean;
  earnedAt?: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  name: string;
  avatarUrl?: string;
  city?: string;
  score: number;
  totalSaves: number;
  totalRedemptions: number;
  totalReviews: number;
}

export interface ABTest {
  id: number;
  offerA: Offer & { impressions: number; ctr: number };
  offerB: Offer & { impressions: number; ctr: number };
  confidence: number;
  winner: 'A' | 'B' | null;
  status: 'running' | 'completed' | 'paused';
  startedAt: string;
}

export interface GroupDeal {
  id: number;
  offerId: number;
  vendorId: number;
  minParticipants: number;
  currentParticipants: number;
  dealStatus: 'collecting' | 'activated' | 'expired';
  expiresAt: string;
  // joined
  title?: string;
  imageUrl?: string;
  discountPercent?: number;
  businessName?: string;
  vendorLogo?: string;
  progressPercent?: number;
  remaining?: number;
  participantsPreview?: { id: number; name: string; avatarUrl?: string }[];
  bundledOffers?: { offerId: number; title: string; imageUrl?: string; businessName: string; vendorId: number }[];
}

export interface Notification {
  id: number;
  userId: number;
  title: string;
  body: string;
  type: string;
  offerId?: number;
  isRead: boolean;
  createdAt: string;
}

/** GET /analytics/heatmap — interaction counts by weekday × hour (server time, IST).
 *  heatmap[d][h]: d = 0 (Sunday) … 6 (Saturday), h = 0 … 23. */
export interface HeatmapData {
  heatmap: number[][];
  days: number;
}

export interface VendorStats {
  impressions: number;
  clicks: number;
  saves: number;
  redemptions: number;
  ctr: number;
  conversionRate: number;
  estimatedRevenue: number;
  roiScore: number;
}

export interface AudienceData {
  peakHours: number[];
  topCities: { city: string; count: number }[];
  engagementRate: number;
  totalImpressions: number;
  totalClicks: number;
  totalSaves: number;
  totalRedemptions: number;
  followersCount: number;
  locked: {
    view_count: boolean; click_count: boolean; save_count: boolean;
    redeemed_count: boolean; subscriber_count: boolean; analytics_city_graph: boolean;
  };
}

export interface BenchmarkData {
  vendor: { avgCtr: number; avgDiscount: number; offersPerMonth: number };
  categoryAvg: { avgCtr: number; avgDiscount: number; offersPerMonth: number };
  percentile: { ctr: number; discount: number; activity: number };
  category: string;
}

export interface StreakStatus {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string;
  nextMilestone: number;
  daysUntilNext: number;
}

export type Language = 'en' | 'ta' | 'hi' | 'te' | 'kn' | 'ml';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}
