import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Image,
  Alert,
  Platform,
  ActivityIndicator,
  Share,
} from 'react-native';
import {
  ArrowLeft,
  Heart,
  Share2,
  ShieldCheck,
  Sprout,
  Star,
  Zap,
  Truck,
  Award,
  Check,
  Sparkles,
  ShoppingCart,
  Repeat,
  MapPin,
  Plus,
  Minus,
  MessageSquare,
  X,
  Send,
  Clock,
  BadgeCheck,
  Leaf,
  Info,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Product } from '../../constants/mockData';
import { safeCategory } from '../../services/api.client';
import { customerService } from '../../services';

export interface ProductDetailsScreenProps {
  product: Product;
  productsList: Product[];
  onBack: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onAddToCart: (product: Product, qty: number) => void;
  onSelectProduct: (product: Product) => void;
  onStartSubscription: (product: Product, qty: number) => void;
  selectedLocation?: { address?: string; city?: string; isGpsVerified?: boolean } | null;
  userPhone?: string;
  customerName?: string;
}

type TabSection = 'overview' | 'origin' | 'reviews';

export const ProductDetailsScreen: React.FC<ProductDetailsScreenProps> = ({
  product,
  productsList,
  onBack,
  isFavorite,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
  onStartSubscription,
  selectedLocation,
  userPhone,
  customerName,
}) => {
  const insets = useSafeAreaInsets();
  const [detailQty, setDetailQty] = useState(1);
  const [activeTab, setActiveTab] = useState<TabSection>('overview');

  // Dynamic Reviews State
  const [reviewsList, setReviewsList] = useState<Array<{
    id: string;
    userName: string;
    rating: number;
    comment: string;
    date: string;
    verifiedPurchase: boolean;
    customerPhone?: string;
  }>>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [reviewerName, setReviewerName] = useState(customerName || '');
  const [validationErrors, setValidationErrors] = useState<{
    rating?: string;
    userName?: string;
    comment?: string;
  }>({});

  const cleanPhone = (userPhone || '').replace(/[^0-9]/g, '');

  // Detect existing customer review
  const existingCustomerReview = useMemo(() => {
    return reviewsList.find(r => {
      if (cleanPhone && r.customerPhone && r.customerPhone.replace(/[^0-9]/g, '') === cleanPhone) return true;
      if (customerName && r.userName && r.userName.toLowerCase() === customerName.toLowerCase()) return true;
      return false;
    });
  }, [reviewsList, cleanPhone, customerName]);

  // Open review modal
  const handleOpenReviewModal = () => {
    setValidationErrors({});
    if (existingCustomerReview) {
      setNewRating(existingCustomerReview.rating || 5);
      setReviewerName(existingCustomerReview.userName || customerName || '');
      setNewComment(existingCustomerReview.comment || '');
    } else {
      setNewRating(5);
      setReviewerName(customerName || reviewerName || '');
      setNewComment('');
    }
    setShowReviewModal(true);
  };

  // Validation
  const validateForm = (): boolean => {
    const errors: { rating?: string; userName?: string; comment?: string } = {};

    if (!newRating || newRating < 1 || newRating > 5) {
      errors.rating = 'Please select a star rating between 1 and 5.';
    }

    const trimmedName = (reviewerName || '').trim();
    if (!trimmedName || trimmedName.length < 2) {
      errors.userName = 'Name must be at least 2 characters.';
    } else if (trimmedName.length > 50) {
      errors.userName = 'Name cannot exceed 50 characters.';
    }

    const trimmedComment = (newComment || '').trim();
    if (!trimmedComment || trimmedComment.length < 10) {
      errors.comment = `Please write at least 10 characters (${trimmedComment.length}/500).`;
    } else if (trimmedComment.length > 500) {
      errors.comment = 'Feedback cannot exceed 500 characters.';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Load reviews
  useEffect(() => {
    let isMounted = true;
    const loadReviews = async () => {
      setIsLoadingReviews(true);

      // Local storage cache lookup
      try {
        const g = globalThis as any;
        const storageKey = `agriflow_product_reviews_${product.id}`;
        const saved = g.localStorage?.getItem(storageKey) || g.window?.localStorage?.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0 && isMounted) {
            setReviewsList(parsed);
          }
        }
      } catch {}

      // Backend API query
      try {
        const apiReviews = await customerService.getProductReviews(product.id);
        if (Array.isArray(apiReviews) && isMounted && apiReviews.length > 0) {
          setReviewsList(apiReviews);
        }
      } catch (err) {
        console.log('[ProductDetails] Error fetching reviews:', err);
      } finally {
        if (isMounted) setIsLoadingReviews(false);
      }
    };

    loadReviews();
    return () => { isMounted = false; };
  }, [product.id]);

  // Submit Review
  const handleSubmitReview = async () => {
    if (!validateForm()) return;

    setIsSubmittingReview(true);
    const trimmedName = reviewerName.trim();
    const trimmedComment = newComment.trim();

    try {
      const res = await customerService.addProductReview(product.id, {
        userName: trimmedName,
        rating: newRating,
        comment: trimmedComment,
        customerPhone: cleanPhone || undefined,
      });

      if (res.success && res.data) {
        const isUpdate = res.isUpdate || Boolean(existingCustomerReview);
        const updatedList = isUpdate
          ? reviewsList.map(r => (r.id === res.data.id || (cleanPhone && r.customerPhone === cleanPhone) ? res.data : r))
          : [res.data, ...reviewsList];

        setReviewsList(updatedList);
        setShowReviewModal(false);
        setNewComment('');
        setValidationErrors({});
        Alert.alert(isUpdate ? 'Review Updated 🎉' : 'Review Published 🎉', 'Thank you for rating our organic produce!');
      } else {
        Alert.alert('Notice', res.message || 'Please check your inputs and try again.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to submit review right now.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Share handler
  const handleShare = async () => {
    try {
      if (Platform.OS === 'web') {
        const g = globalThis as any;
        if (g.navigator?.share) {
          await g.navigator.share({
            title: product.name,
            text: `Check out ${product.name} on Mathira Organic Farming! 🌿`,
            url: g.location?.href,
          });
          return;
        }
      }
      await Share.share({
        message: `Check out ${product.name} (₹${product.price}/${product.unit}) on Mathira Organic Farming! 🌿 100% Certified Organic.`,
        title: product.name,
      });
    } catch {
      Alert.alert('Product Link', `Share link copied for ${product.name}!`);
    }
  };

  // Calculations
  const origPrice = (product as any).originalPrice || (product as any).mrp || Math.round(product.price * 1.25);
  const savings = Math.max(0, origPrice - product.price);
  const discountPct = origPrice > product.price ? Math.round(((origPrice - product.price) / origPrice) * 100) : 20;

  const avgRating = useMemo(() => {
    if (reviewsList.length > 0) {
      const sum = reviewsList.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
      return (sum / reviewsList.length).toFixed(1);
    }
    return product.rating ? Number(product.rating).toFixed(1) : '4.9';
  }, [reviewsList, product.rating]);

  const customerCity = selectedLocation?.city || (selectedLocation?.address ? selectedLocation.address.split(',')[0].trim() : 'Local Area');
  const vendorName = product.vendor?.businessName || product.vendorName || (product as any).farmName || 'Mathira Certified Farm';
  const vendorLocation = product.vendor?.address || product.vendorAddress || `${customerCity} Organic Cluster`;
  const certNumber = (product as any).certificationNumber || (product as any).certificateNo || 'TN-ORG-4821';

  const relatedProducts = useMemo(() => {
    return productsList
      .filter(p => p.id !== product.id && (safeCategory(p.category) === safeCategory(product.category) || p.organicCertified))
      .slice(0, 6);
  }, [productsList, product.id, product.category]);

  return (
    <View className="flex-1 bg-slate-50">
      {/* ── Responsive Centralized Wrapper (Perfect on mobile, tablet, and wide desktop screens) ── */}
      <View className="flex-1 w-full max-w-2xl mx-auto bg-white shadow-sm relative">
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 100 }}
        >
          {/* ========================================================
              1. HERO MEDIA & FLOATING NAVIGATION
          ======================================================== */}
          <View className="relative w-full h-[320px] bg-slate-900 overflow-hidden">
            <Image
              source={{
                uri: product.imageUrl || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=800&auto=format&fit=crop&q=80',
              }}
              className="w-full h-full"
              resizeMode="cover"
            />

            {/* Dark gradient vignette at bottom for badge contrast */}
            <View className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent" />

            {/* Top Navigation Bar with Frosted Buttons */}
            <View
              style={{
                top: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 16) + 4,
              }}
              className="absolute left-4 right-4 flex-row items-center justify-between z-20"
            >
              {/* Back Button */}
              <TouchableOpacity
                onPress={onBack}
                activeOpacity={0.8}
                className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md items-center justify-center border border-white/20 shadow-md"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel="Go back"
              >
                <ArrowLeft size={20} color="#FFFFFF" strokeWidth={2.5} />
              </TouchableOpacity>

              {/* Action Buttons: Favorite + Share */}
              <View className="flex-row items-center gap-2.5">
                <TouchableOpacity
                  onPress={() => onToggleFavorite(product.id)}
                  activeOpacity={0.8}
                  className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md items-center justify-center border border-white/20 shadow-md"
                  accessibilityLabel="Add to favorites"
                >
                  <Heart
                    size={19}
                    color={isFavorite ? '#EF4444' : '#FFFFFF'}
                    fill={isFavorite ? '#EF4444' : 'transparent'}
                    strokeWidth={2.2}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleShare}
                  activeOpacity={0.8}
                  className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md items-center justify-center border border-white/20 shadow-md"
                  accessibilityLabel="Share product"
                >
                  <Share2 size={18} color="#FFFFFF" strokeWidth={2.2} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Floating Badges at Base of Hero */}
            <View className="absolute bottom-3 left-4 right-4 flex-row items-center justify-between z-10">
              <View className="flex-row items-center gap-1.5 bg-emerald-950/85 backdrop-blur-sm px-3 py-1.5 rounded-full border border-emerald-500/40 shadow-sm">
                <ShieldCheck size={14} color="#86EFAC" />
                <Text className="text-emerald-100 text-xs font-bold">100% Certified Organic</Text>
              </View>

              {savings > 0 && (
                <View className="bg-amber-500 px-3 py-1.5 rounded-full shadow-sm">
                  <Text className="text-white text-xs font-black">{discountPct}% OFF</Text>
                </View>
              )}
            </View>
          </View>

          {/* ========================================================
              2. PRODUCT IDENTITY & PRICING
          ======================================================== */}
          <View className="bg-white px-5 pt-4 pb-3 -mt-3 rounded-t-3xl shadow-xs">
            {/* Category Pill & Rating */}
            <View className="flex-row items-center justify-between mb-2">
              <View className="bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md">
                <Text className="text-[11px] font-black text-emerald-800 tracking-wider">
                  {safeCategory(product.category).toUpperCase()}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setActiveTab('reviews')}
                className="flex-row items-center gap-1.5 bg-amber-50 border border-amber-200/60 px-2.5 py-1 rounded-md"
              >
                <Star size={13} color="#F59E0B" fill="#F59E0B" />
                <Text className="text-xs font-black text-amber-900">{avgRating}</Text>
                <Text className="text-slate-400 text-[11px]">({reviewsList.length} reviews)</Text>
              </TouchableOpacity>
            </View>

            {/* Product Title */}
            <Text className="text-xl font-extrabold text-slate-900 tracking-tight leading-7 mb-2">
              {product.name}
            </Text>

            {/* Pricing Row */}
            <View className="flex-row items-baseline gap-2 mb-3">
              <Text className="text-2xl font-black text-emerald-900">
                ₹{product.price}
              </Text>
              <Text className="text-xs text-slate-500 font-bold">/ {product.unit || 'Kg'}</Text>
              {origPrice > product.price && (
                <Text className="text-xs text-slate-400 line-through font-medium">₹{origPrice}</Text>
              )}
              {savings > 0 && (
                <View className="bg-emerald-100 px-2 py-0.5 rounded-md">
                  <Text className="text-emerald-800 font-bold text-[11px]">Save ₹{savings}</Text>
                </View>
              )}
            </View>

            {/* Express Delivery & Stock Banner */}
            <View className="flex-row items-center bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 gap-2.5 mb-4">
              <View className="w-8 h-8 rounded-xl bg-white border border-emerald-200 items-center justify-center shadow-xs shrink-0">
                <Zap size={16} color="#16A34A" fill="#16A34A" />
              </View>
              <View className="flex-1">
                <Text className="text-xs font-bold text-slate-900">
                  Express Delivery in 15–20 Mins
                </Text>
                <Text className="text-[11px] text-slate-500">
                  Delivered fresh from certified cluster hubs
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5 bg-white px-2.5 py-1 rounded-full border border-emerald-200 shrink-0">
                <View className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <Text className="text-[11px] font-bold text-emerald-700">In Stock</Text>
              </View>
            </View>

            {/* Quantity Stepper & Pack Selector */}
            <View className="flex-row justify-between items-center bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mb-4">
              <View className="flex-1 mr-3">
                <Text className="text-xs font-bold text-slate-900">Select Quantity</Text>
                <Text className="text-[11px] text-slate-500 mt-0.5">
                  Pack Size: {product.unit || '1 Pack'} · ₹{product.price * detailQty} Total
                </Text>
              </View>

              {/* Stepper Controls */}
              <View className="flex-row items-center bg-white border border-emerald-600 rounded-xl p-1 gap-2 shadow-xs">
                <TouchableOpacity
                  onPress={() => setDetailQty(Math.max(1, detailQty - 1))}
                  activeOpacity={0.8}
                  className="w-8 h-8 rounded-lg items-center justify-center bg-emerald-700 active:bg-emerald-800"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Decrease quantity"
                >
                  <Minus size={15} color="#FFFFFF" strokeWidth={3} />
                </TouchableOpacity>

                <View className="min-w-[28px] items-center justify-center px-1">
                  <Text className="text-base font-extrabold text-slate-900 text-center">
                    {detailQty}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => setDetailQty(detailQty + 1)}
                  activeOpacity={0.8}
                  className="w-8 h-8 rounded-lg items-center justify-center bg-emerald-700 active:bg-emerald-800"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Increase quantity"
                >
                  <Plus size={15} color="#FFFFFF" strokeWidth={3} />
                </TouchableOpacity>
              </View>
            </View>

            {/* ========================================================
                3. MODERN SEGMENTED TABS
            ======================================================== */}
            <View className="flex-row bg-slate-100 p-1 rounded-xl mb-4">
              {[
                { key: 'overview', label: 'Overview' },
                { key: 'origin', label: 'Farm Origin' },
                { key: 'reviews', label: `Reviews (${reviewsList.length})` },
              ].map(t => {
                const isActive = activeTab === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => setActiveTab(t.key as TabSection)}
                    className={`flex-1 py-2 items-center justify-center rounded-lg ${isActive ? 'bg-white shadow-xs' : ''}`}
                    activeOpacity={0.8}
                  >
                    <Text className={`text-xs font-bold ${isActive ? 'text-emerald-900 font-extrabold' : 'text-slate-500'}`}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* TAB CONTENT: 1. OVERVIEW */}
            {activeTab === 'overview' && (
              <View className="gap-3.5">
                {/* Description */}
                <View className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                  <Text className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                    About this Harvest
                  </Text>
                  <Text className="text-slate-700 text-xs leading-5">
                    {product.description ||
                      'Grown in naturally enriched soil using bio-compost and heirloom seeds. Harvested at optimal ripeness to retain full micronutrients, natural aroma, and crisp texture without synthetic preservatives.'}
                  </Text>
                </View>

                {/* Benefits List */}
                {product.benefits && product.benefits.length > 0 && (
                  <View className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4 gap-2">
                    <Text className="text-xs font-bold text-emerald-950 uppercase tracking-wider mb-0.5">
                      Nutritional & Health Highlights
                    </Text>
                    {product.benefits.map((b: string, i: number) => (
                      <View key={i} className="flex-row items-start gap-2">
                        <View className="w-4 h-4 rounded-full bg-emerald-200 items-center justify-center mt-0.5 shrink-0">
                          <Check size={10} color="#16A34A" strokeWidth={3} />
                        </View>
                        <Text className="flex-1 text-slate-800 text-xs leading-4 font-medium">{b}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Storage & Freshness Advice */}
                <View className="flex-row items-center gap-2.5 bg-amber-50 border border-amber-200/80 rounded-2xl p-3">
                  <Sparkles size={16} color="#CA8A04" />
                  <Text className="flex-1 text-amber-950 text-[11px] leading-4">
                    <Text className="font-bold">Freshness Tip: </Text>
                    Store in a cool dry area or refrigerator at 4°C–8°C. Best consumed within 3–4 days of doorstep delivery.
                  </Text>
                </View>

                {/* 4 Purity Highlights Grid */}
                <View className="flex-row flex-wrap justify-between gap-y-2 mt-1">
                  <View className="w-[48.5%] bg-white border border-slate-200 rounded-xl p-2.5 flex-row items-center gap-2 shadow-2xs">
                    <View className="w-7 h-7 rounded-lg bg-emerald-50 items-center justify-center shrink-0">
                      <ShieldCheck size={15} color="#059669" />
                    </View>
                    <View className="flex-1">
                      <Text className="font-bold text-slate-900 text-xs">Zero Pesticides</Text>
                      <Text className="text-slate-400 text-[10px]">100% Lab Tested</Text>
                    </View>
                  </View>

                  <View className="w-[48.5%] bg-white border border-slate-200 rounded-xl p-2.5 flex-row items-center gap-2 shadow-2xs">
                    <View className="w-7 h-7 rounded-lg bg-emerald-50 items-center justify-center shrink-0">
                      <Sprout size={15} color="#059669" />
                    </View>
                    <View className="flex-1">
                      <Text className="font-bold text-slate-900 text-xs">Native Seeds</Text>
                      <Text className="text-slate-400 text-[10px]">Non-GMO Heritage</Text>
                    </View>
                  </View>

                  <View className="w-[48.5%] bg-white border border-slate-200 rounded-xl p-2.5 flex-row items-center gap-2 shadow-2xs">
                    <View className="w-7 h-7 rounded-lg bg-blue-50 items-center justify-center shrink-0">
                      <Truck size={15} color="#2563EB" />
                    </View>
                    <View className="flex-1">
                      <Text className="font-bold text-slate-900 text-xs">Direct Farm Drop</Text>
                      <Text className="text-slate-400 text-[10px]">Early Morning Slot</Text>
                    </View>
                  </View>

                  <View className="w-[48.5%] bg-white border border-slate-200 rounded-xl p-2.5 flex-row items-center gap-2 shadow-2xs">
                    <View className="w-7 h-7 rounded-lg bg-amber-50 items-center justify-center shrink-0">
                      <Award size={15} color="#D97706" />
                    </View>
                    <View className="flex-1">
                      <Text className="font-bold text-slate-900 text-xs">Fair Trade</Text>
                      <Text className="text-slate-400 text-[10px]">Fair to Farmers</Text>
                    </View>
                  </View>
                </View>
              </View>
            )}

            {/* TAB CONTENT: 2. FARM ORIGIN */}
            {activeTab === 'origin' && (
              <View className="gap-3.5">
                <View className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4 shadow-xs">
                  <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-row items-center gap-2.5 flex-1 mr-2">
                      <View className="w-10 h-10 rounded-xl bg-emerald-100 items-center justify-center border border-emerald-200">
                        <Sprout size={20} color="#047857" />
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-center gap-1.5">
                          <Text className="text-sm font-extrabold text-slate-900" numberOfLines={1}>
                            {vendorName}
                          </Text>
                          <View className="bg-emerald-100 px-1.5 py-0.2 rounded border border-emerald-300">
                            <Text className="text-[9px] font-black text-emerald-800">VERIFIED</Text>
                          </View>
                        </View>
                        <Text className="text-xs text-slate-500 font-medium mt-0.5" numberOfLines={1}>
                          📍 {vendorLocation}
                        </Text>
                      </View>
                    </View>

                    <View className="bg-white px-2.5 py-1 rounded-lg border border-emerald-200 items-end">
                      <Text className="text-[10px] font-bold text-slate-400">Hub Radius</Text>
                      <Text className="text-xs font-black text-emerald-700">~2.8 km</Text>
                    </View>
                  </View>

                  <View className="pt-2.5 border-t border-emerald-200/60 flex-row items-center justify-between">
                    <View className="flex-row items-center gap-1">
                      <ShieldCheck size={14} color="#059669" />
                      <Text className="text-[11px] font-bold text-slate-700">Cert #{certNumber}</Text>
                    </View>
                    <View className="flex-row items-center gap-1">
                      <BadgeCheck size={14} color="#D97706" />
                      <Text className="text-[11px] font-bold text-amber-800">NPOP & Jaivik Bharat</Text>
                    </View>
                  </View>
                </View>

                <View className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 gap-2">
                  <Text className="text-xs font-bold text-slate-900">Farm-to-Doorstep Traceability</Text>
                  <Text className="text-[11px] text-slate-600 leading-4">
                    Harvested within 24 hours of delivery. Packed in hygienic, food-grade eco-packaging and transported in temperature-monitored clusters.
                  </Text>
                </View>
              </View>
            )}

            {/* TAB CONTENT: 3. REVIEWS */}
            {activeTab === 'reviews' && (
              <View className="gap-3.5">
                {/* Rating Overview Card */}
                <View className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <View className="flex-row items-center justify-between mb-3">
                    <View>
                      <View className="flex-row items-center gap-2">
                        <Star size={20} color="#F59E0B" fill="#F59E0B" />
                        <Text className="text-xl font-extrabold text-slate-900">{avgRating}</Text>
                        <Text className="text-xs text-slate-500 font-medium">/ 5.0</Text>
                      </View>
                      <Text className="text-[11px] text-slate-400 mt-0.5">
                        Based on {reviewsList.length} verified customer review{reviewsList.length === 1 ? '' : 's'}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={handleOpenReviewModal}
                      className="bg-emerald-700 px-3 py-1.5 rounded-xl flex-row items-center gap-1.5 active:bg-emerald-800 shadow-xs"
                    >
                      <MessageSquare size={13} color="#FFFFFF" />
                      <Text className="text-xs font-bold text-white">
                        {existingCustomerReview ? 'Edit Review' : 'Rate Produce'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Reviews List */}
                  {isLoadingReviews ? (
                    <ActivityIndicator size="small" color="#059669" style={{ marginVertical: 20 }} />
                  ) : reviewsList.length === 0 ? (
                    <View className="py-6 items-center justify-center">
                      <Sparkles size={24} color="#059669" />
                      <Text className="text-xs font-bold text-slate-800 mt-2">No reviews yet for this harvest</Text>
                      <Text className="text-[11px] text-slate-500 text-center mt-0.5 mb-3">
                        Be the first customer to share feedback on taste, freshness, and aroma!
                      </Text>
                      <TouchableOpacity
                        onPress={handleOpenReviewModal}
                        className="bg-emerald-600 px-3.5 py-1.5 rounded-xl flex-row items-center gap-1.5"
                      >
                        <MessageSquare size={12} color="#FFFFFF" />
                        <Text className="text-xs font-bold text-white">Write First Review</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    reviewsList.map((rev) => (
                      <View key={rev.id} className="pt-3 border-t border-slate-200/70 mb-2">
                        <View className="flex-row items-center justify-between mb-1">
                          <View className="flex-row items-center gap-1.5">
                            <Text className="text-xs font-bold text-slate-800">{rev.userName}</Text>
                            {rev.verifiedPurchase && (
                              <View className="flex-row items-center bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                <Check size={9} color="#07843D" />
                                <Text className="text-[9px] font-bold text-emerald-800 ml-0.5">Verified</Text>
                              </View>
                            )}
                          </View>
                          <Text className="text-[10px] text-slate-400">{rev.date}</Text>
                        </View>

                        {/* Star Rating */}
                        <View className="flex-row items-center gap-0.5 mb-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              size={11}
                              color={s <= rev.rating ? '#F59E0B' : '#CBD5E1'}
                              fill={s <= rev.rating ? '#F59E0B' : 'transparent'}
                            />
                          ))}
                        </View>
                        <Text className="text-xs text-slate-600 leading-4">{rev.comment}</Text>
                      </View>
                    ))
                  )}
                </View>
              </View>
            )}

            {/* ========================================================
                4. PAIRS WELL WITH (RELATED PRODUCE CAROUSEL)
            ======================================================== */}
            {relatedProducts.length > 0 && (
              <View className="mt-5 mb-2">
                <View className="flex-row items-center justify-between mb-2.5">
                  <Text className="text-sm font-extrabold text-slate-900">
                    Pairs Well With
                  </Text>
                  <Text className="text-[11px] text-emerald-800 font-bold">Frequently Bought Together</Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10, paddingVertical: 2 }}
                >
                  {relatedProducts.map(rp => (
                    <TouchableOpacity
                      key={rp.id}
                      className="w-36 bg-white border border-slate-200 rounded-2xl p-2.5 shadow-2xs"
                      onPress={() => {
                        onSelectProduct(rp);
                        setDetailQty(1);
                      }}
                      activeOpacity={0.8}
                    >
                      <Image
                        source={{ uri: rp.imageUrl || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300&auto=format&fit=crop&q=80' }}
                        className="w-full h-24 rounded-xl mb-1.5"
                        resizeMode="cover"
                      />
                      <Text className="text-xs font-bold text-slate-900" numberOfLines={1}>{rp.name}</Text>
                      <View className="flex-row justify-between items-center mt-1.5">
                        <Text className="text-xs font-black text-emerald-900">₹{rp.price}</Text>
                        <TouchableOpacity
                          className="bg-emerald-700 px-2 py-1 rounded-lg active:bg-emerald-800"
                          onPress={() => onAddToCart(rp, 1)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                          <Text className="text-white text-[10px] font-black">+ ADD</Text>
                        </TouchableOpacity>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </ScrollView>

        {/* ========================================================
            5. STICKY BOTTOM PURCHASE BAR
        ======================================================== */}
        <View
          style={{
            paddingBottom: Math.max(insets.bottom, Platform.OS === 'android' ? 12 : 8) + 6,
          }}
          className="absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 px-5 pt-3 flex-row items-center justify-between shadow-xl z-30"
        >
          <View className="flex-1 mr-3">
            <Text className="text-[10px] font-black text-emerald-800 uppercase tracking-wider">TOTAL PRICE</Text>
            <Text className="text-2xl font-black text-slate-900 leading-tight">₹{product.price * detailQty}</Text>
            <Text className="text-[11px] text-slate-500 font-medium" numberOfLines={1}>
              {detailQty} {detailQty === 1 ? 'pack' : 'packs'} · Incl. all taxes
            </Text>
          </View>

          <View className="flex-row items-center gap-2 shrink-0">
            {product.oneTimeAllowed && (
              <TouchableOpacity
                className="flex-row items-center justify-center gap-1.5 bg-emerald-700 px-4 py-3 rounded-2xl shadow-xs active:bg-emerald-800"
                onPress={() => onAddToCart(product, detailQty)}
                activeOpacity={0.85}
              >
                <ShoppingCart size={16} color="#FFFFFF" strokeWidth={2.3} />
                <Text className="text-white text-xs font-black">Add to Cart</Text>
              </TouchableOpacity>
            )}

            {product.subscriptionAllowed !== false && (
              <TouchableOpacity
                className="flex-row items-center justify-center gap-1.5 bg-[#F2C500] px-3.5 py-3 rounded-2xl shadow-xs active:bg-amber-400"
                onPress={() => onStartSubscription(product, detailQty)}
                activeOpacity={0.85}
              >
                <Repeat size={15} color="#18352B" strokeWidth={2.5} />
                <Text className="text-[#18352B] text-xs font-black">Subscribe</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ========================================================
            6. WRITE / EDIT REVIEW MODAL
        ======================================================== */}
        <Modal visible={showReviewModal} transparent animationType="slide">
          <View className="flex-1 bg-black/60 justify-end">
            <View className="bg-white rounded-t-3xl p-5 max-h-[90%]">
              <View className="flex-row items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <View className="flex-1 mr-3">
                  <Text className="text-base font-extrabold text-slate-900">
                    {existingCustomerReview ? 'Update Your Review' : 'Rate & Review Produce'}
                  </Text>
                  <Text className="text-xs text-slate-500 mt-0.5" numberOfLines={1}>
                    {product.name} · Certified Organic Farm Produce
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setShowReviewModal(false);
                    setValidationErrors({});
                  }}
                  className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center shrink-0"
                >
                  <X size={16} color="#64748B" />
                </TouchableOpacity>
              </View>

              {/* Star Picker */}
              <View className="mb-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-bold text-slate-700">Overall Rating *</Text>
                  <Text className="text-xs font-black text-amber-700">
                    {newRating === 5 ? '5.0 - Excellent 🌟' :
                     newRating === 4 ? '4.0 - Very Good 👍' :
                     newRating === 3 ? '3.0 - Good' :
                     newRating === 2 ? '2.0 - Fair' : '1.0 - Needs Improvement'}
                  </Text>
                </View>
                <View className="flex-row items-center gap-2.5 mt-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity
                      key={star}
                      onPress={() => {
                        setNewRating(star);
                        if (validationErrors.rating) {
                          setValidationErrors(prev => ({ ...prev, rating: undefined }));
                        }
                      }}
                      className="p-1"
                      activeOpacity={0.7}
                    >
                      <Star
                        size={28}
                        color={star <= newRating ? '#F59E0B' : '#CBD5E1'}
                        fill={star <= newRating ? '#F59E0B' : 'transparent'}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                {validationErrors.rating && (
                  <Text className="text-[11px] text-red-600 font-semibold mt-1">
                    {validationErrors.rating}
                  </Text>
                )}
              </View>

              {/* Customer Name */}
              <View className="mb-3">
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-xs font-bold text-slate-700">Your Full Name *</Text>
                  <Text className="text-[10px] text-slate-400">Min. 2 characters</Text>
                </View>
                <TextInput
                  className={`bg-slate-50 border ${validationErrors.userName ? 'border-red-400 bg-red-50/30' : 'border-slate-200'} rounded-xl px-3.5 py-2.5 text-sm text-slate-800`}
                  placeholder="e.g. Aarthi Sundaram"
                  placeholderTextColor="#94A3B8"
                  maxLength={50}
                  value={reviewerName}
                  onChangeText={(text) => {
                    setReviewerName(text);
                    if (validationErrors.userName) {
                      setValidationErrors(prev => ({ ...prev, userName: undefined }));
                    }
                  }}
                />
                {validationErrors.userName && (
                  <Text className="text-[11px] text-red-600 font-semibold mt-1">
                    {validationErrors.userName}
                  </Text>
                )}
              </View>

              {/* Review Comment */}
              <View className="mb-4">
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-xs font-bold text-slate-700">Detailed Feedback / Review *</Text>
                  <Text className={`text-[10px] font-bold ${newComment.trim().length < 10 ? 'text-amber-600' : 'text-emerald-700'}`}>
                    {newComment.trim().length}/500 chars (min. 10)
                  </Text>
                </View>
                <TextInput
                  className={`bg-slate-50 border ${validationErrors.comment ? 'border-red-400 bg-red-50/30' : 'border-slate-200'} rounded-xl px-3.5 py-2.5 text-sm text-slate-800 min-h-[85px]`}
                  placeholder="Share details about harvest freshness, aroma, taste, packaging and punctuality..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  maxLength={500}
                  value={newComment}
                  onChangeText={(text) => {
                    setNewComment(text);
                    if (validationErrors.comment) {
                      setValidationErrors(prev => ({ ...prev, comment: undefined }));
                    }
                  }}
                />
                {validationErrors.comment ? (
                  <Text className="text-[11px] text-red-600 font-semibold mt-1">
                    {validationErrors.comment}
                  </Text>
                ) : (
                  <Text className="text-[10px] text-slate-400 mt-1">
                    Help fellow customers & local farmers with authentic produce feedback.
                  </Text>
                )}
              </View>

              {/* Action Button */}
              <TouchableOpacity
                onPress={handleSubmitReview}
                disabled={isSubmittingReview}
                className={`py-3.5 rounded-xl items-center justify-center flex-row gap-2 shadow-sm ${isSubmittingReview ? 'bg-emerald-800' : 'bg-emerald-700 active:bg-emerald-800'}`}
                activeOpacity={0.85}
              >
                {isSubmittingReview ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Send size={15} color="#FFFFFF" />
                )}
                <Text className="text-white font-bold text-sm">
                  {isSubmittingReview
                    ? 'Saving Review...'
                    : existingCustomerReview
                    ? 'Update My Review'
                    : 'Submit Verified Review'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
};
