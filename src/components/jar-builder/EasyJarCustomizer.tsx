import { localizeRecord } from '../../language/catalog';
import React, { useState, useEffect, useMemo } from 'react';
import { CatalogManager } from '../../services/catalogManager';
import {
  calculateJarPrice,
  calculatePackagingFillState,
  getNutBulkDensity,
} from './models/ingredients';
import { useLanguage } from '../../language/translations';
import type { JarDefinition, IngredientDefinition, JaarmoCollectionType } from '../../types/builder';
import type { LeadSubmission } from '../../types';
import {
  ArrowLeft,
  Check,
  ShoppingBag,
  Sparkles,
  RotateCcw,
  Plus,
  Minus,
  Layers,
  Tag,
  Phone,
  User,
  MapPin,
  Search,
  Sliders,
  CheckCheck
} from 'lucide-react';

interface EasyJarCustomizerProps {
  onBackToSite: () => void;
  onOrderSaved?: (lead: LeadSubmission) => void;
  initialCollection?: JaarmoCollectionType;
}

interface LabelCustomizerBlockProps {
  customLabel: string;
  setCustomLabel: (val: string) => void;
  packageName?: string;
}

const LabelCustomizerBlock: React.FC<LabelCustomizerBlockProps> = ({
  customLabel,
  setCustomLabel,
  packageName
}) => {
  const { t, isRtl } = useLanguage();

  return (
    <div className="bg-[#FAF7F2] rounded-2xl p-3.5 sm:p-5 border border-[#E8DFD0] space-y-2.5 sm:space-y-3">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#173B28] text-[#8CB84B] flex items-center justify-center shrink-0">
            <Tag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs sm:text-sm text-[#173B28] flex items-center gap-1.5">
              <span>{t("site.customLabelTitle")}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#EBF3E8] border border-[#BCD8B6] text-[#245E35] text-[9px] sm:text-[10px] font-bold">
                {t("site.customLabelFreeBadge")}
              </span>
            </h4>
            <p className="text-[10px] sm:text-[11px] text-[#7A6D5C] line-clamp-1 sm:line-clamp-none">
              {t("site.customLabelDesc")}
            </p>
          </div>
        </div>

        {customLabel && (
          <button
            type="button"
            onClick={() => setCustomLabel('')}
            className="text-[10px] sm:text-[11px] text-[#A93226] hover:underline cursor-pointer self-end sm:self-auto"
          >
            {t("site.customLabelClear")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 items-center">
        <div>
          <input
            type="text"
            maxLength={40}
            placeholder={t("site.customLabelPlaceholder")}
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            className="w-full px-3 py-2 sm:py-2.5 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28] font-medium focus:outline-none focus:border-[#173B28] shadow-2xs"
          />
          <div className="flex items-center justify-between mt-1 px-1 text-[10px] text-[#8C8070]">
            <span>{t("site.customLabelMaxChars")}</span>
            <span className="font-sans-clean font-bold">{customLabel.length}/40</span>
          </div>
        </div>

        {/* Live Ribbon Preview */}
        <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-[#E0D6C4] flex items-center gap-2.5 sm:gap-3 shadow-2xs">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-br from-[#D4AF37] via-[#F3E5AB] to-[#AA7C11] p-0.5 flex items-center justify-center shrink-0 shadow-xs">
            <div className="w-full h-full bg-[#FAF7F2] rounded-md flex flex-col items-center justify-center">
              <span className="text-[7px] sm:text-[8px] font-bold text-[#173B28] tracking-widest">JAARMO</span>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[8px] sm:text-[9px] uppercase tracking-wider font-bold text-[#8C8070] block">
              {t("site.customLabelPreviewTag")}
            </span>
            <p className="text-xs font-bold text-[#173B28] truncate font-sans-clean">
              {customLabel.trim()
                ? `"${customLabel.trim()}"`
                : (isRtl
                    ? `«${packageName || 'جارمو ارتیزانال'}»`
                    : `"${packageName || 'Jaarmo Reserve'}"`)}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Tag Suggestions */}
      <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 pt-1 border-t border-[#EDE4D5]">
        <span className="text-[9px] sm:text-[10px] text-[#8C8070] font-bold">{t("site.customLabelQuickIdeas")}</span>
        {[
          t("builder.family.reserve"),
          t("builder.happy.birthday"),
          t("builder.daily.energy.boost"),
          t("builder.coffee.companion")
        ].map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setCustomLabel(tag)}
            className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-white hover:bg-[#EFE8DA] border border-[#DDD3C2] text-[9px] sm:text-[10px] text-[#7A6D5C] font-medium transition-colors cursor-pointer"
          >
            + {tag}
          </button>
        ))}
      </div>
    </div>
  );
};

export const EasyJarCustomizer: React.FC<EasyJarCustomizerProps> = ({
  onBackToSite,
  onOrderSaved,
  initialCollection = 'mixed'
}) => {
  const { t, lang, isRtl, formatNumber } = useLanguage();

  // Dynamic catalog from CatalogManager (live managed by Admin)
  const [storedJars, setJars] = useState<JarDefinition[]>(() => CatalogManager.getJars());
  const [storedNuts, setNutsList] = useState<IngredientDefinition[]>(() => CatalogManager.getNuts());

  const [storedRecipes, setRecipes] = useState(() => CatalogManager.getPrefilledRecipes());

  const jars = useMemo(() => storedJars.map(record => localizeRecord(record, lang)), [storedJars, lang]);
  const nutsList = useMemo(() => storedNuts.map(record => localizeRecord(record, lang)), [storedNuts, lang]);
  const recipes = useMemo(() => storedRecipes.map(record => localizeRecord(record, lang)), [storedRecipes, lang]);

  const [activeCollection, setActiveCollection] = useState<JaarmoCollectionType>(initialCollection);
  const [selectedJarId, setSelectedJarId] = useState(() => jars[0]?.id || '');
  const handleSelectCollection = (collection: JaarmoCollectionType) => setActiveCollection(collection);

  const selectedJar = useMemo(() => {
    return jars.find((j) => j.id === selectedJarId) || jars[0] || {
      id: 'default-packaging',
      name: t("builder.default.packaging"),
      packagingType: 'jar',
      usableVolumeMl: 800,
      capacityGrams: 500,
      basePrice: 0,
      tagline: 'Custom Packaging',
      description: 'Custom packaging option'
    };
  }, [jars, selectedJarId]);

  // Usable volume in ml of the currently selected packaging
  const usableVolumeMl = useMemo(() => {
    if (selectedJar?.usableVolumeMl && selectedJar.usableVolumeMl > 0) {
      return selectedJar.usableVolumeMl;
    }
    if (selectedJar?.capacityGrams && selectedJar.capacityGrams > 0) {
      return Math.round(selectedJar.capacityGrams / 0.6);
    }
    return 800;
  }, [selectedJar]);

  const capacity = selectedJar.capacityGrams || 500;

  // Single Nut selection (for 'single' mode)
  const [selectedSingleNutId, setSelectedSingleNutId] = useState<string>(() => {
    return nutsList[0]?.id || '';
  });

  // Custom ingredients map for 'mixed' mode: nutId -> grams
  const [mixedIngredients, setMixedIngredients] = useState<Record<string, number>>(() => {
    return {};
  });

  // Custom Inscription
  const [customLabel, setCustomLabel] = useState('');

  // Search filter for nuts
  const [nutSearch, setNutSearch] = useState('');

  // Checkout modal state
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const orderNotes = '';
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<LeadSubmission | null>(null);
  const [checkoutError, setCheckoutError] = useState('');

  // Listen to Admin changes in real time
  useEffect(() => {
    return CatalogManager.subscribe(() => {
      setRecipes(CatalogManager.getPrefilledRecipes());
      setJars(CatalogManager.getJars());
      setNutsList(CatalogManager.getNuts());
    });
  }, []);

  // Compute effective ingredients depending on current activeCollection
  const effectiveIngredients = useMemo<Record<string, number>>(() => {
    if (activeCollection === 'single') {
      // Physically 100% fill the usable volume with the single chosen nut based on its bulk density
      const nutId = nutsList.find(n => n.id === selectedSingleNutId)?.id || nutsList[0]?.id;
      if (!nutId) return {};
      const nut = nutsList.find((n) => n.id === nutId);
      const density = getNutBulkDensity(nut);
      const physicalGrams = Math.round(usableVolumeMl * density);
      return { [nutId]: physicalGrams };
    }

    if (activeCollection === 'mixed') {
      return mixedIngredients;
    }

    // Only admin-saved recipes are available.
    const recipe = recipes.find((r) => r.id === activeCollection);
    if (!recipe) return {};

    const computed: Record<string, number> = {};
    const ratios = recipe.ratios;
    const ratioEntries = Object.entries(ratios);
    let totalAllocated = 0;

    ratioEntries.forEach(([nutId, ratio], idx) => {
      if (idx === ratioEntries.length - 1) {
        // Last ingredient takes whatever remains to reach capacity exactly
        computed[nutId] = Math.max(0, capacity - totalAllocated);
      } else {
        const grams = Math.round((capacity * ratio) / 25) * 25;
        computed[nutId] = grams;
        totalAllocated += grams;
      }
    });

    return computed;
  }, [activeCollection, selectedSingleNutId, mixedIngredients, capacity, usableVolumeMl, nutsList, recipes]);

  // Precise volumetric packaging fill state
  const fillState = useMemo(() => {
    return calculatePackagingFillState(selectedJar, effectiveIngredients, nutsList);
  }, [selectedJar, effectiveIngredients, nutsList]);

  const totalGrams = fillState.totalGrams;
  const totalVolumeMl = fillState.totalVolumeMl;
  const remainingVolumeMl = fillState.remainingVolumeMl;
  const fillPercent = fillState.fillPercent;
  const isFull = fillState.isFull;

  // Authoritative price calculation using admin-set prices & volume
  const priceDetails = useMemo(() => {
    return calculateJarPrice(selectedJar, effectiveIngredients, nutsList);
  }, [selectedJar, effectiveIngredients, nutsList]);

  // Handlers for 'mixed' mode steppers with bulk density awareness
  const handleUpdateMixedGrams = (nutId: string, delta: number) => {
    const current = mixedIngredients[nutId] || 0;
    const nut = nutsList.find((n) => n.id === nutId);
    const density = getNutBulkDensity(nut);

    if (delta > 0) {
      const neededVolumeMl = delta / density;
      if (neededVolumeMl > remainingVolumeMl + 1.0) {
        // Add as many grams as physically fit in the remaining volume
        const allowedAdd = Math.max(0, Math.round(remainingVolumeMl * density));
        if (allowedAdd > 0) {
          setMixedIngredients((prev) => ({
            ...prev,
            [nutId]: current + allowedAdd
          }));
        }
        return;
      }
    }

    const target = Math.max(0, current + delta);
    setMixedIngredients((prev) => {
      const copy = { ...prev };
      if (target <= 0) {
        delete copy[nutId];
      } else {
        copy[nutId] = target;
      }
      return copy;
    });
  };

  const handleSetExactMixedGrams = (nutId: string, grams: number) => {
    const nut = nutsList.find((n) => n.id === nutId);
    const density = getNutBulkDensity(nut);
    const currentGrams = mixedIngredients[nutId] || 0;
    const currentNutVolume = currentGrams / density;
    const otherVolume = totalVolumeMl - currentNutVolume;
    const availableVolume = Math.max(0, usableVolumeMl - otherVolume);
    const maxFittingGrams = Math.round(availableVolume * density);
    const clamped = Math.max(0, Math.min(maxFittingGrams, grams));

    setMixedIngredients((prev) => {
      const copy = { ...prev };
      if (clamped <= 0) {
        delete copy[nutId];
      } else {
        copy[nutId] = clamped;
      }
      return copy;
    });
  };

  const handleAutoBalanceMixed = () => {
    const activeIds = Object.keys(mixedIngredients).filter((id) => (mixedIngredients[id] || 0) > 0);
    const targetIds = activeIds.length > 0 ? activeIds : nutsList.slice(0, 4).map((n) => n.id);
    if (targetIds.length === 0) return;

    const volumeShare = usableVolumeMl / targetIds.length;
    const newMix: Record<string, number> = {};

    targetIds.forEach((id) => {
      const nut = nutsList.find((n) => n.id === id);
      const density = getNutBulkDensity(nut);
      const shareGrams = Math.round((volumeShare * density) / 10) * 10;
      newMix[id] = shareGrams;
    });

    setMixedIngredients(newMix);
  };

  const handleClearMixed = () => {
    setMixedIngredients({});
  };

  // Convert current prefilled recipe to custom mixed for fine-tuning
  const handleCustomizePrefilledRecipe = () => {
    setMixedIngredients({ ...effectiveIngredients });
    setActiveCollection('mixed');
  };

  // Filtered nuts list for cards
  const filteredNuts = useMemo(() => {
    return nutsList.filter((n) => {
      const query = nutSearch.toLowerCase().trim();
      if (!query) return true;
      return (
        n.name.toLowerCase().includes(query) ||
        (n.description && n.description.toLowerCase().includes(query)) ||
        (n.origin && n.origin.toLowerCase().includes(query))
      );
    });
  }, [nutsList, nutSearch]);

  // Selected nut definition in single mode
  const singleNutDef = useMemo(() => {
    return nutsList.find((n) => n.id === selectedSingleNutId) || nutsList[0];
  }, [nutsList, selectedSingleNutId]);

  // Current prefilled recipe definition
  const currentRecipe = useMemo(() => {
    return recipes.find((r) => r.id === activeCollection);
  }, [activeCollection, recipes]);

  // Submit checkout order
  const handleConfirmOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      setCheckoutError(t("builder.please.enter.a.valid.phone.number"));
      return;
    }
    if (!customerName.trim()) {
      setCheckoutError(t("builder.please.enter.your.name"));
      return;
    }

    if (!jars.length || !nutsList.length || !priceDetails.breakdown.length) return;
    setIsSubmitting(true);
    setCheckoutError('');

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderId = `JM-ORD-${new Date().getFullYear()}-${randomSuffix}`;

    let variantTitle = t("builder.customOrder");
    let orderTypeLabel: 'prefilled_jar' | 'single_nut_jar' | 'custom_jar' = 'custom_jar';

    if (currentRecipe) {
      variantTitle = currentRecipe.name;
      orderTypeLabel = 'prefilled_jar';
    } else if (activeCollection === 'single') {
      variantTitle = t("builder.singleOrder", { name: singleNutDef?.name || "" });
      orderTypeLabel = 'single_nut_jar';
    }

    const newOrder: LeadSubmission = {
      id: orderId,
      mobile: customerPhone.trim(),
      countryCode: '',
      fullName: customerName.trim(),
      variantInterest: variantTitle,
      inquiryType: 'vip_reserve',
      notes: orderNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
      status: 'new',
      orderType: orderTypeLabel,
      orderCategory: activeCollection,
      jarName: selectedJar.name,
      jarSize: `${selectedJar.capacityGrams}g`,
      totalGrams,
      totalPrice: priceDetails.totalPrice,
      shippingAddress: customerAddress.trim() || undefined,
      customLabel: customLabel.trim() || undefined,
      ingredientsBreakdown: priceDetails.breakdown.map((item) => ({
        id: item.ingredientId,
        name: item.name,
        persianName: item.persianName,
        grams: item.grams,
        price: item.price
      }))
    };

    try {
      const stored = localStorage.getItem('jaarmo_leads');
      const currentLeads: LeadSubmission[] = stored ? JSON.parse(stored) : [];
      const updated = [newOrder, ...currentLeads];
      localStorage.setItem('jaarmo_leads', JSON.stringify(updated));

      if (onOrderSaved) {
        onOrderSaved(newOrder);
      }

      setConfirmedOrder(newOrder);
    } catch (err) {
      console.error('Error saving order:', err);
      setCheckoutError(t("builder.failed.to.save.order.please.try.again"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!jars.length || !nutsList.length) {
    return <main className="min-h-screen bg-[#FBF8F1] p-8" dir={isRtl ? 'rtl' : 'ltr'}>
      <button onClick={onBackToSite} className="underline mb-8">{t("builder.back.to.home")}</button>
      <h1 className="text-2xl font-bold">{t("builder.the.builder.is.not.ready.yet")}</h1>
      <p>{t("builder.add.ingredients.and.packaging.in.admin.to.start.building.a.jar")}</p>
    </main>;
  }

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen w-full bg-[#FAF7F2] text-[#1D2B22] font-display flex flex-col selection:bg-[#8CB84B]/30"
    >
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E8DFC8] px-4 sm:px-8 py-3.5 shadow-2xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToSite}
              className="w-9 h-9 rounded-xl bg-white border border-[#DDD3C2] hover:bg-[#EFE7D8] text-[#173B28] flex items-center justify-center transition-colors shadow-2xs cursor-pointer"
              title={t("builder.return.to.store")}
            >
              <ArrowLeft className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg sm:text-xl text-[#173B28] tracking-tight">
                  {t("builder.select.your.jaarmo.jar")}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EBF3E8] border border-[#BCD8B6] text-[#245E35] text-[10px] font-bold">
                  {t("builder.freshly.roasted")}
                </span>
              </div>
              <p className="text-[11px] text-[#8C8070] font-sans-clean hidden sm:block">
                {t("builder.choose.a.single.ingredient.a.custom.mix.or.an.available.recipe")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsCheckoutOpen(true)}
              disabled={totalGrams === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-all shadow-md active:scale-98 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#8CB84B]" />
              <span className="hidden sm:inline">
                {t("builder.checkout")}
              </span>
              <span className="bg-[#8CB84B] text-[#173B28] px-2 py-0.5 rounded-md font-sans-clean text-[11px] font-bold">
                {formatNumber(priceDetails.totalPrice)} {t("builder.irr")}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-8 py-3.5 sm:py-6 space-y-3.5 sm:space-y-6 pb-24 sm:pb-8">

        {/* 5-MODE LUXURY SELECTOR BAR (Mobile-Optimized Horizontal Strip & Desktop Grid) */}
        <section className="bg-white rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 border border-[#E3D9C8] shadow-xs">
          <div className="flex items-center justify-between mb-1.5 sm:mb-2 px-1 sm:px-2">
            <span className="text-[11px] sm:text-xs font-bold text-[#173B28] uppercase tracking-wider">
              {t("site.collectionTitle")}
            </span>
            <span className="text-[10px] sm:text-[11px] text-[#8C8070]">
              {t("site.collectionSubtitle")}
            </span>
          </div>

          {/* Compact 1-row scrollable strip on mobile, 5-col grid on desktop */}
          <div className="flex sm:grid sm:grid-cols-2 gap-1.5 sm:gap-2.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            {recipes.map(recipe => <button key={recipe.id} type="button" onClick={() => handleSelectCollection(recipe.id)} className="p-3 border rounded-xl text-start">
              <strong>{recipe.name}</strong><p>{recipe.tagline}</p>
            </button>)}

            {/* 4. Single - Small size (300g) */}
            <button
              onClick={() => handleSelectCollection('single')}
              className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl border-2 text-left min-w-[125px] sm:min-w-0 transition-all cursor-pointer flex flex-col justify-between shrink-0 sm:shrink ${
                activeCollection === 'single'
                  ? 'border-[#8CB84B] bg-[#F7FAF4] shadow-sm ring-1 ring-[#8CB84B]/20 scale-[1.01]'
                  : 'border-[#EAE1D2] bg-[#FAF7F2] hover:bg-white hover:border-[#D9CFBE]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="w-5 h-5 sm:w-7 sm:h-7 rounded-lg bg-[#EBF5EE] text-[#245E35] flex items-center justify-center font-bold text-xs shrink-0">
                  🌰
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#EBF5EE] text-[#245E35] text-[8px] sm:text-[9px] font-bold font-sans-clean shrink-0">
                  {t("site.colSingleBadge")}
                </span>
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-[#173B28] leading-tight truncate">
                {t("site.colSingleName")}
              </h3>
              <p className="text-[8px] sm:text-[10px] text-[#7A6D5C] mt-0.5 line-clamp-1">
                {t("site.colSingleTagline")}
              </p>
            </button>

            {/* 5. Mixed - Choose Size */}
            <button
              onClick={() => handleSelectCollection('mixed')}
              className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl border-2 text-left min-w-[125px] sm:min-w-0 transition-all cursor-pointer flex flex-col justify-between shrink-0 sm:shrink ${
                activeCollection === 'mixed'
                  ? 'border-[#173B28] bg-[#F7FAF4] shadow-sm ring-1 ring-[#173B28]/20 scale-[1.01]'
                  : 'border-[#EAE1D2] bg-[#FAF7F2] hover:bg-white hover:border-[#D9CFBE]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="w-5 h-5 sm:w-7 sm:h-7 rounded-lg bg-[#173B28] text-[#8CB84B] flex items-center justify-center font-bold text-xs shrink-0">
                  <Sliders className="w-3 h-3 sm:w-4 sm:h-4" />
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#EBF3E8] text-[#245E35] text-[8px] sm:text-[9px] font-bold font-sans-clean shrink-0">
                  {t("site.colMixedBadge")}
                </span>
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-[#173B28] leading-tight truncate">
                {t("site.colMixedName")}
              </h3>
              <p className="text-[8px] sm:text-[10px] text-[#7A6D5C] mt-0.5 line-clamp-1">
                {t("site.colMixedTagline")}
              </p>
            </button>
          </div>
        </section>

        {/* STEP 1: JAR SIZE ENFORCEMENT & COMPACT PRESENTATION */}
        <section className="bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-4 border border-[#E3D9C8] shadow-xs">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 sm:gap-2 mb-2 sm:mb-2.5 pb-2 border-b border-[#F0EAE1]">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#173B28] text-white text-[10px] sm:text-xs font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <h2 className="text-xs sm:text-sm font-bold text-[#173B28]">
                {activeCollection === 'mixed'
                  ? t("site.selectJarTitle")
                  : t("site.jarDedicatedNotice")}
              </h2>
            </div>
            <span className="text-[10px] sm:text-[11px] font-sans-clean font-bold text-[#173B28] bg-[#EBF5EE] px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full border border-[#BCD8B6] shrink-0">
              {t("builder.volume", { volume: usableVolumeMl, weight: formatNumber(selectedJar.capacityGrams) })}
            </span>
          </div>

          {/* Empty jars check */}
          {jars.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#DDD3C2] text-center text-xs text-[#7A6D5C]">
              {t("builder.no.packaging.options.defined.in.admin.yet.please.configure.packaging.in.the.admin.portal")}
            </div>
          ) : activeCollection !== 'mixed' ? (
            <div className="bg-[#FAF7F2] rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-[#E8DFD0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-11 rounded-lg bg-white border border-[#DDD3C2] flex flex-col justify-between p-0.5 shadow-2xs shrink-0">
                  <div className="w-full h-1.5 rounded-xs bg-gradient-to-r from-[#D4AF37] to-[#AA7C11]" />
                  <span className="text-[6px] font-bold text-[#173B28] text-center tracking-tighter">JAARMO</span>
                  <div className="w-full h-0.5 bg-[#173B28]/20 rounded-full" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-xs sm:text-sm text-[#173B28]">
                      {selectedJar.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EBF3E8] text-[#245E35] text-[10px] font-bold font-sans-clean">
                      {usableVolumeMl} ml · {formatNumber(selectedJar.capacityGrams || 500)}g
                    </span>
                  </div>
                  <p className="text-[10px] text-[#7A6D5C] mt-0.5 leading-snug">
                    {selectedJar.tagline || (t("builder.standard.jaarmo.packaging"))}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between w-full sm:w-auto gap-3 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-[#EFE8DA]">
                <div className="text-right sm:text-left">
                  <span className="text-[9px] text-[#8C8070] block">{t("site.jarPriceLabel")}</span>
                  <span className="font-bold text-xs sm:text-sm text-[#173B28] font-sans-clean">
                    {formatNumber(selectedJar.basePrice)} {t("site.toman")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveCollection('mixed')}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFE7D8] border border-[#DDD3C2] text-[10px] font-bold text-[#245E35] transition-colors cursor-pointer"
                >
                  {t("site.switchSizeMixed")}
                </button>
              </div>
            </div>
          ) : (
            /* In Mixed mode, show dynamic packaging options */
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
              {jars.map((jar) => {
                const isSelected = jar.id === selectedJarId;
                const vol = jar.usableVolumeMl && jar.usableVolumeMl > 0 ? jar.usableVolumeMl : (jar.capacityGrams ? Math.round(jar.capacityGrams / 0.6) : 800);
                return (
                  <button
                    key={jar.id}
                    type="button"
                    onClick={() => setSelectedJarId(jar.id)}
                    className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#173B28] bg-[#F7FAF4] shadow-sm ring-1 ring-[#173B28]/20'
                        : 'border-[#E8DFD0] bg-[#FAF7F2] hover:bg-white hover:border-[#D9CFBE]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] sm:text-xs font-bold text-[#173B28] truncate">
                        {jar.name}
                      </span>
                      {isSelected && (
                        <span className="w-3.5 h-3.5 rounded-full bg-[#173B28] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2 h-2 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#EBF3E8] text-[#245E35] text-[9px] font-bold font-sans-clean w-fit mb-1">
                      {vol} ml · {formatNumber(jar.capacityGrams || 500)}g
                    </span>
                    <span className="text-[10px] sm:text-xs font-bold text-[#173B28] font-sans-clean">
                      {formatNumber(jar.basePrice)} {t("site.toman")}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* STEP 2: CONTENT DEPENDING ON COLLECTION */}

        {/* ======================================================== */}
        {/* VIEW A: PREFILLED JARS (Daily, Active, Break)            */}
        {/* ======================================================== */}
        {currentRecipe && (
          <section className="bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 border border-[#E3D9C8] shadow-xs space-y-4 sm:space-y-6 animate-fadeIn">
            {/* Responsive Hero Showcase - Compact Horizontal Layout */}
            <div className="flex flex-row items-center gap-3 sm:gap-6 pb-3 sm:pb-5 border-b border-[#F0EAE1]">
              {/* Compact Hero Image */}
              <div className="w-22 h-22 sm:w-44 sm:h-44 rounded-xl sm:rounded-2xl bg-[#FAF7F2] border border-[#E8DFD0] relative overflow-hidden flex items-center justify-center shrink-0">
                <div
                  className="absolute inset-0 opacity-10"
                  style={{ backgroundColor: currentRecipe.accentColor }}
                />
                <img
                  src={currentRecipe.heroImage}
                  alt={currentRecipe.name}
                  className="w-full h-full object-contain p-1.5 drop-shadow-md hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-white/90 backdrop-blur-xs border border-[#DDD3C2] text-[8px] sm:text-[9px] font-bold text-[#173B28] font-sans-clean">
                  {formatNumber(selectedJar.capacityGrams)}g
                </div>
              </div>

              {/* Recipe Story & Specs */}
              <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-bold text-white shadow-2xs"
                    style={{ backgroundColor: currentRecipe.accentColor }}
                  >
                    {currentRecipe.name}
                  </span>
                  <span className="text-[10px] sm:text-xs text-[#8C8070] italic truncate">
                    {currentRecipe.tagline}
                  </span>
                </div>

                <h3 className="text-sm sm:text-xl font-bold text-[#173B28] truncate">
                  {currentRecipe.name}
                </h3>

                <p className="text-[11px] sm:text-xs text-[#7A6D5C] line-clamp-2 leading-relaxed">
                  {currentRecipe.description}
                </p>

                {/* Benefits Badges */}
                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                  {currentRecipe.benefits.slice(0, 3).map((b) => (
                    <span
                      key={b}
                      className="px-2 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E3D9C8] text-[#173B28] text-[9px] sm:text-[10px] font-medium flex items-center gap-1"
                    >
                      <Sparkles className="w-2.5 h-2.5 text-[#8CB84B]" />
                      <span>{b}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Curated Nut Proportions with Compact Grid on Mobile */}
            <div>
              <div className="flex items-center justify-between mb-2.5 sm:mb-3">
                <h4 className="font-bold text-xs sm:text-sm text-[#173B28] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span>{t("builder.curated.nut.proportions")}</span>
                </h4>
                <button
                  onClick={handleCustomizePrefilledRecipe}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE7D8] text-[#173B28] border border-[#DDD3C2] text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Sliders className="w-3 h-3 text-[#8CB84B]" />
                  <span>{t("builder.customize.mix")}</span>
                </button>
              </div>

              {/* Compact Nut Cards (2-col mobile, 4-col desktop) */}
              {nutsList.length === 0 ? (
                <div className="p-5 text-center rounded-xl bg-[#FAF7F2] border border-[#E8DFD0]">
                  <p className="text-xs text-[#7A6D5C]">
                    {t("builder.nuts.for.this.jar.will.be.loaded.once.defined.in.the.admin.portal.tap.below.to.place.an.order")}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                  {Object.entries(effectiveIngredients).map(([nutId, grams]) => {
                    const nut = nutsList.find((n) => n.id === nutId);
                    if (!nut) return null;
                    const ratio = Math.round((grams / capacity) * 100);

                    return (
                      <div
                        key={nutId}
                        className="p-2 sm:p-3 rounded-xl bg-[#FAF7F2] border border-[#E8DFD0] flex flex-col justify-between group hover:border-[#8CB84B] transition-colors"
                      >
                        <div className="w-full h-20 sm:h-28 rounded-lg overflow-hidden bg-white border border-[#E3D9C8] mb-1.5 relative flex items-center justify-center">
                          {nut.imageUrl ? (
                            <img
                              src={nut.imageUrl}
                              alt={nut.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center text-3xl"
                              style={{ backgroundColor: `${nut.visual?.color || '#8CB84B'}25` }}
                            >
                              🌰
                            </div>
                          )}
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-[#173B28]/90 text-white text-[9px] font-sans-clean font-bold">
                            {ratio}%
                          </span>
                        </div>

                        <div>
                          <h5 className="font-bold text-[11px] sm:text-xs text-[#173B28] truncate">
                            {nut.name}
                          </h5>
                          <div className="flex items-center justify-between text-[10px] mt-1 pt-1 border-t border-[#E8DFD0]">
                            <span className="text-[#8C8070]">{t("builder.net")}</span>
                            <strong className="text-[#245E35] font-sans-clean">{grams}g</strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Label Personalization for Prefilled Jar */}
            <LabelCustomizerBlock
              customLabel={customLabel}
              setCustomLabel={setCustomLabel}
              packageName={currentRecipe.name}
            />

            {/* Quick 1-Click Order Bar */}
            <div className="pt-3 border-t border-[#F0EAE1] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <span className="text-[11px] text-[#8C8070] block">
                  {t("builder.total.calculation")}
                </span>
                <span className="text-lg sm:text-2xl font-bold text-[#173B28] font-sans-clean">
                  {formatNumber(priceDetails.totalPrice)} {t("site.toman")}
                </span>
              </div>

              <button
                onClick={() => setIsCheckoutOpen(true)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white font-bold text-xs sm:text-sm shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-[#8CB84B]" />
                <span>{t("builder.orderRecipe", { name: currentRecipe.name })}</span>
              </button>
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* VIEW B: JAARMO SINGLE (Single Nut Filled to 100%)         */}
        {/* ======================================================== */}
        {activeCollection === 'single' && (
          <section className="bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 border border-[#E3D9C8] shadow-xs space-y-4 sm:space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 pb-2.5 border-b border-[#F0EAE1]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#8CB84B] text-[#173B28] text-[10px] sm:text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <h3 className="text-xs sm:text-base font-bold text-[#173B28]">
                    {t("builder.select.your.single.nut.variety")}
                  </h3>
                </div>
                <p className="text-[10px] sm:text-xs text-[#7A6D5C] mt-0.5">
                  {t("builder.the.entire.jar.is.filled.to.100.capacity.with.only.your.chosen.single.variety.nut")}
                </p>
              </div>

              {singleNutDef && (
                <div className="px-2.5 py-1 rounded-lg bg-[#EBF5EE] border border-[#BCD8B6] text-[10px] sm:text-xs text-[#173B28] font-bold">
                  {t("builder.active")} <span className="text-[#245E35]">{singleNutDef.name} ({Math.round(usableVolumeMl * getNutBulkDensity(singleNutDef))}g)</span>
                </div>
              )}
            </div>

            {/* Compact Nut Grid for Single Mode (2-col mobile, 3/4-col desktop) */}
            {filteredNuts.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-[#FAF7F2] border border-[#E3D9C8]">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#DDD3C2] flex items-center justify-center text-2xl mx-auto mb-2.5">
                  🌰
                </div>
                <h4 className="font-bold text-sm text-[#173B28] mb-1">
                  {t("builder.no.nuts.registered.yet")}
                </h4>
                <p className="text-xs text-[#7A6D5C] max-w-sm mx-auto mb-4">
                  {t("builder.to.enable.single.nut.mode.add.your.nut.varieties.and.prices.in.the.admin.portal")}
                </p>
                <a
                  href="#admin"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span>{t("builder.go.to.admin.portal")}</span>
                </a>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {filteredNuts.map((nut) => {
                  const isSelected = nut.id === selectedSingleNutId;
                  const nutDensity = getNutBulkDensity(nut);
                  const physicalGrams = Math.round(usableVolumeMl * nutDensity);
                  const fullNutPrice = nut.pricePerGram * physicalGrams;
                  const fullJarPrice = selectedJar.basePrice + fullNutPrice;

                  return (
                    <div
                      key={nut.id}
                      onClick={() => setSelectedSingleNutId(nut.id)}
                      className={`rounded-xl sm:rounded-2xl border-2 p-2.5 sm:p-3.5 transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'border-[#8CB84B] bg-[#F7FAF4] shadow-sm ring-1 ring-[#8CB84B]/30 scale-[1.01]'
                          : 'border-[#E8DFD0] bg-[#FAF7F2] hover:border-[#D5CBBC] hover:bg-white'
                      }`}
                    >
                      <div>
                        <div className="w-full h-22 sm:h-36 rounded-lg sm:rounded-xl overflow-hidden bg-white border border-[#E3D9C8] mb-2 relative flex items-center justify-center group">
                          {nut.imageUrl ? (
                            <img
                              src={nut.imageUrl}
                              alt={nut.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center text-3xl"
                              style={{ backgroundColor: `${nut.visual?.color || '#8CB84B'}25` }}
                            >
                              🌰
                            </div>
                          )}

                          {isSelected && (
                            <div className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-[#173B28] text-[#8CB84B] text-[9px] font-bold flex items-center gap-1 shadow-xs">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                              <span className="hidden sm:inline">{t("builder.selected")}</span>
                            </div>
                          )}

                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-xs text-white text-[9px] font-sans-clean font-bold">
                            {formatNumber(nut.pricePerGram * 50)} {t("builder.irr.50g")}
                          </span>
                        </div>

                        <div className="mb-1">
                          <h4 className="font-bold text-xs sm:text-sm text-[#173B28] leading-tight truncate">
                            {nut.name}
                          </h4>
                          <span className="text-[10px] text-[#7A6D5C] block truncate">
                            {physicalGrams}g {`(${nutDensity.toFixed(2)} g/ml)`}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 mt-2 border-t border-[#E8DFD0] flex items-center justify-between text-[10px] sm:text-xs">
                        <span className="text-[#8C8070] truncate">
                          {t("builder.total")}
                        </span>
                        <strong className="text-xs sm:text-sm font-bold text-[#173B28] font-sans-clean">
                          {formatNumber(fullJarPrice)} {t("site.toman")}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Label Personalization for Single Nut Jar */}
            <LabelCustomizerBlock
              customLabel={customLabel}
              setCustomLabel={setCustomLabel}
              packageName={`Jaarmo Single · ${singleNutDef?.name || ''}`}
            />

            {/* Single Nut Checkout Action */}
            <div className="pt-3 border-t border-[#F0EAE1] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <span className="text-[11px] text-[#8C8070] block">
                  {singleNutDef?.name} — {formatNumber(totalGrams)}g
                </span>
                <span className="text-lg sm:text-2xl font-bold text-[#173B28] font-sans-clean">
                  {formatNumber(priceDetails.totalPrice)} {t("site.toman")}
                </span>
              </div>

              <button
                onClick={() => setIsCheckoutOpen(true)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white font-bold text-xs sm:text-sm shadow-md transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-[#8CB84B]" />
                <span>{t("builder.order.single.nut.jar")}</span>
              </button>
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* VIEW C: JAARMO MIXED (Free Custom Blend Builder)         */}
        {/* ======================================================== */}
        {activeCollection === 'mixed' && (
          <section className="bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 border border-[#E3D9C8] shadow-xs space-y-4 sm:space-y-6 animate-fadeIn">
            {/* Mixed Header & Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-[#F0EAE1]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#173B28] text-white text-[10px] sm:text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <h3 className="text-xs sm:text-base font-bold text-[#173B28]">
                    {t("builder.blend.nuts.set.custom.quantities")}
                  </h3>
                </div>
                <p className="text-[10px] sm:text-xs text-[#7A6D5C] mt-0.5">
                  {t("builder.add.any.combination.of.roasted.nuts.and.set.exact.weights.to.fill.your.jar")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="relative">
                  <input
                    type="text"
                    placeholder={t("builder.search.nuts")}
                    value={nutSearch}
                    onChange={(e) => setNutSearch(e.target.value)}
                    className="pl-7 pr-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#DDD3C2] text-xs text-[#173B28] placeholder-[#9A8D7B] focus:outline-none focus:border-[#173B28]"
                  />
                  <Search className="w-3 h-3 text-[#8C8070] absolute left-2 top-1/2 -translate-y-1/2" />
                </div>

                <button
                  onClick={handleAutoBalanceMixed}
                  className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DA] text-[#173B28] border border-[#DDD3C2] text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                  title={t("builder.auto.balance")}
                >
                  <Sparkles className="w-3 h-3 text-[#8CB84B]" />
                  <span>{t("builder.auto.balance")}</span>
                </button>

                {totalGrams > 0 && (
                  <button
                    onClick={handleClearMixed}
                    className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FBEAEA] text-[#A93226] border border-[#DDD3C2] text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                    title={t("builder.clear.all")}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t("builder.clear")}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Real-time Jar Filling Progress Bar (Physical Volumetric) */}
            <div className="bg-[#FAF7F2] rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-[#E8DFD0]">
              <div className="flex items-center justify-between text-xs font-bold text-[#173B28] mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span className="text-[11px] sm:text-xs">
                    {t("builder.packaging.fill.meter")}{' '}
                    <strong className="font-sans-clean">{Math.round(totalVolumeMl)}</strong> / {usableVolumeMl} ml ({fillPercent}%) · <span className="text-[#6B5E4F] font-normal">{totalGrams}g</span>
                  </span>
                </div>
                <span className={`text-[10px] font-sans-clean px-2 py-0.5 rounded-full ${
                  isFull
                    ? 'bg-[#EBF3E8] text-[#245E35] border border-[#BCD8B6]'
                    : 'bg-[#FFF6E6] text-[#A06010] border border-[#FAD7A0]'
                }`}>
                  {isFull
                    ? t("builder.full")
                    : t("builder.remaining", { volume: formatNumber(Math.round(remainingVolumeMl)) })}
                </span>
              </div>

              {/* Volumetric Progress track */}
              <div className="w-full h-3 bg-[#EAE2D3] rounded-full overflow-hidden flex p-0.5">
                {Object.entries(mixedIngredients).map(([nutId, grams]) => {
                  if (grams <= 0) return null;
                  const nut = nutsList.find((n) => n.id === nutId);
                  const density = getNutBulkDensity(nut);
                  const nutVolumeMl = grams / density;
                  const widthPercent = (nutVolumeMl / usableVolumeMl) * 100;
                  return (
                    <div
                      key={nutId}
                      className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                      style={{
                        width: `${widthPercent}%`,
                        backgroundColor: nut?.visual?.color || '#8CB84B'
                      }}
                      title={`${nut?.name}: ${grams}g (${Math.round(nutVolumeMl)}ml)`}
                    />
                  );
                })}
              </div>

              {/* Nut Chips in Mixed */}
              {totalGrams > 0 && (
                <div className="flex flex-wrap items-center gap-1 mt-2 pt-1.5 border-t border-[#EDE4D5]">
                  {Object.entries(mixedIngredients).map(([nutId, grams]) => {
                    if (grams <= 0) return null;
                    const nut = nutsList.find((n) => n.id === nutId);
                    return (
                      <span
                        key={nutId}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#DDD3C2] text-[10px] font-bold text-[#173B28] shadow-2xs"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: nut?.visual?.color || '#8CB84B' }}
                        />
                        <span>{nut?.name}</span>
                        <strong className="font-sans-clean text-[#245E35]">{grams}g</strong>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Compact Nut Cards for Mixed Customizer (2-col mobile, 3-col desktop) */}
            {filteredNuts.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-[#FAF7F2] border border-[#E3D9C8]">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#DDD3C2] flex items-center justify-center text-2xl mx-auto mb-2.5">
                  🌰
                </div>
                <h4 className="font-bold text-sm text-[#173B28] mb-1">
                  {t("builder.no.nuts.registered.yet")}
                </h4>
                <p className="text-xs text-[#7A6D5C] max-w-sm mx-auto mb-4">
                  {t("builder.to.build.a.custom.mix.configure.nuts.and.prices.in.the.admin.portal")}
                </p>
                <a
                  href="#admin"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span>{t("builder.go.to.admin.portal")}</span>
                </a>
              </div>
            ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
              {filteredNuts.map((nut) => {
                const currentGrams = mixedIngredients[nut.id] || 0;
                const isSelected = currentGrams > 0;
                const pricePer50g = nut.pricePerGram * 50;

                return (
                  <div
                    key={nut.id}
                    className={`rounded-xl sm:rounded-2xl border-2 p-2.5 sm:p-3.5 transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#8CB84B] bg-[#F8FAF5] shadow-xs'
                        : 'border-[#E8DFD0] bg-[#FAF7F2] hover:border-[#D5CBBC]'
                    }`}
                  >
                    <div>
                      <div className="w-full h-20 sm:h-32 rounded-lg sm:rounded-xl overflow-hidden bg-white border border-[#E3D9C8] mb-1.5 relative flex items-center justify-center group">
                        {nut.imageUrl ? (
                          <img
                            src={nut.imageUrl}
                            alt={nut.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center text-3xl"
                            style={{ backgroundColor: `${nut.visual?.color || '#8CB84B'}25` }}
                          >
                            🌰
                          </div>
                        )}

                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-xs text-white text-[9px] font-sans-clean font-bold">
                          {formatNumber(pricePer50g)} {t("builder.irr.50g")}
                        </span>
                      </div>

                      <div className="mb-1">
                        <h4 className="font-bold text-xs sm:text-sm text-[#173B28] leading-tight truncate">
                          {nut.name}
                        </h4>
                        <span className="text-[10px] text-[#7A6D5C] block truncate">
                          {nut.origin}
                        </span>
                      </div>
                    </div>

                    {/* Steppers & Presets */}
                    <div className="pt-2 mt-1 border-t border-[#E8DFD0] space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#8C8070]">{t("builder.weight")}</span>
                        <strong className="font-sans-clean text-[#173B28]">
                          {currentGrams} <span className="font-normal text-[9px] text-[#8C8070]">g</span>
                        </strong>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleUpdateMixedGrams(nut.id, -50)}
                          disabled={currentGrams <= 0}
                          className="w-7 h-7 rounded-lg bg-white border border-[#DDD3C2] hover:bg-[#EFE8DA] text-[#173B28] flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer shrink-0"
                          title="-50g"
                        >
                          <Minus className="w-3 h-3" />
                        </button>

                        <div className="flex-1 grid grid-cols-2 gap-0.5 sm:grid-cols-3 sm:gap-1">
                          {[50, 100].map((amt) => {
                            const isActive = currentGrams === amt;
                            return (
                              <button
                                key={amt}
                                onClick={() => handleSetExactMixedGrams(nut.id, amt)}
                                className={`py-1 rounded-md text-[9px] font-sans-clean font-bold border transition-colors cursor-pointer ${
                                  isActive
                                    ? 'bg-[#173B28] text-white border-[#173B28]'
                                    : 'bg-white text-[#173B28] border-[#DDD3C2] hover:bg-[#F3ECE0]'
                                }`}
                              >
                                {amt}g
                              </button>
                            );
                          })}
                        </div>

                        <button
                          onClick={() => handleUpdateMixedGrams(nut.id, 50)}
                          disabled={isFull}
                          className="w-7 h-7 rounded-lg bg-white border border-[#DDD3C2] hover:bg-[#EFE8DA] text-[#173B28] flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer shrink-0"
                          title="+50g"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            )}

            {/* Custom Label & Mixed Checkout */}
            <div className="pt-3 border-t border-[#F0EAE1] space-y-3">
              <LabelCustomizerBlock
                customLabel={customLabel}
                setCustomLabel={setCustomLabel}
                packageName="Jaarmo Mixed Custom Blend"
              />

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div>
                  <span className="text-[11px] text-[#8C8070] block">
                    {t("builder.total.custom.mix.price")}
                  </span>
                  <span className="text-lg sm:text-2xl font-bold text-[#173B28] font-sans-clean">
                    {formatNumber(priceDetails.totalPrice)} {t("site.toman")}
                  </span>
                </div>

                <button
                  onClick={() => setIsCheckoutOpen(true)}
                  disabled={totalGrams === 0}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white font-bold text-xs sm:text-sm shadow-md transition-all active:scale-98 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4 text-[#8CB84B]" />
                  <span>{t("builder.checkout.custom.mix")}</span>
                </button>
              </div>
            </div>
          </section>
        )}

      </main>

      {/* STICKY BOTTOM CHECKOUT STRIP ON MOBILE (< sm) */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-md border-t border-[#E0D5C3] p-2.5 sm:hidden flex items-center justify-between shadow-lg">
        <div className="min-w-0 pr-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#173B28]">
            <span className="truncate">{selectedJar.name}</span>
            <span className="px-1.5 py-0.2 bg-[#EBF3E8] text-[#245E35] rounded-md text-[10px] font-sans-clean font-bold shrink-0">
              {totalGrams}g
            </span>
          </div>
          <div className="text-xs font-bold text-[#245E35] font-sans-clean">
            {formatNumber(priceDetails.totalPrice)} {t("site.toman")}
          </div>
        </div>

        <button
          onClick={() => setIsCheckoutOpen(true)}
          disabled={totalGrams === 0}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#173B28] text-white text-xs font-bold shadow-md active:scale-95 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <ShoppingBag className="w-3.5 h-3.5 text-[#8CB84B]" />
          <span>{t("builder.checkout")}</span>
        </button>
      </div>

      {/* CHECKOUT MODAL */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-[#FAF7F2] rounded-3xl p-6 sm:p-7 border-2 border-[#DED4C4] shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            {confirmedOrder ? (
              /* Success Confirmation */
              <div className="text-center space-y-4 py-3">
                <div className="w-14 h-14 rounded-full bg-[#EBF5EE] text-[#245E35] flex items-center justify-center mx-auto border border-[#BCD8B6]">
                  <CheckCheck className="w-8 h-8" />
                </div>

                <h3 className="text-xl font-bold text-[#173B28]">
                  {t("builder.order.placed.successfully")}
                </h3>

                <p className="text-xs text-[#7A6D5C] leading-relaxed max-w-sm mx-auto">
                  {t("builder.confirmed", { id: confirmedOrder.id, phone: confirmedOrder.mobile })}
                </p>

                {/* Summary Card */}
                <div className="bg-white rounded-2xl p-4 border border-[#E3D9C8] text-xs text-left space-y-2 font-sans-clean">
                  <div className="flex justify-between">
                    <span className="text-[#8C8070]">{t("builder.product")}</span>
                    <strong className="text-[#173B28]">{confirmedOrder.variantInterest}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8C8070]">{t("builder.total.weight")}</span>
                    <strong className="text-[#173B28]">{confirmedOrder.totalGrams}g</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-[#F0EAE1]">
                    <span className="text-[#8C8070]">{t("builder.total.price")}</span>
                    <strong className="text-[#245E35] text-sm">
                      {formatNumber(confirmedOrder.totalPrice || 0)} {t("builder.irr")}
                    </strong>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => {
                      setIsCheckoutOpen(false);
                      setConfirmedOrder(null);
                      onBackToSite();
                    }}
                    className="w-full py-3 rounded-2xl bg-[#173B28] text-white font-bold text-xs hover:bg-[#204F36] transition-colors cursor-pointer"
                  >
                    {t("builder.return.to.showcase")}
                  </button>
                </div>
              </div>
            ) : (
              /* Order Form */
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD0] mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#173B28]">
                      {t("builder.complete.your.jaarmo.order")}
                    </h3>
                    <span className="text-xs text-[#7A6D5C]">
                      {currentRecipe?.name}
                      {activeCollection === 'single' && t("builder.singleOrder", { name: singleNutDef?.name || "" })}
                      {activeCollection === 'mixed' && t("builder.customOrder")}
                      {' · '}{selectedJar.name} ({totalGrams}g)
                    </span>
                  </div>
                  <button
                    onClick={() => setIsCheckoutOpen(false)}
                    className="w-8 h-8 rounded-xl bg-white border border-[#DDD3C2] text-[#8C8070] hover:text-[#173B28] flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {checkoutError && (
                  <div className="p-3 rounded-xl bg-[#FDEDEC] text-[#C0392B] border border-[#FADBD8] text-xs font-bold mb-3">
                    {checkoutError}
                  </div>
                )}

                <form onSubmit={handleConfirmOrder} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block font-bold text-[#4B3F32] mb-1">
                      {t("builder.full.name")}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder={t("builder.e.g.alexander.vance")}
                        className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28] focus:outline-none focus:border-[#173B28]"
                      />
                      <User className="w-3.5 h-3.5 text-[#8C8070] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#4B3F32] mb-1">
                      {t("builder.contact.mobile.number")}
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="0912..."
                        className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-white border border-[#DDD3C2] text-xs font-bold text-[#173B28] focus:outline-none focus:border-[#173B28]"
                      />
                      <Phone className="w-3.5 h-3.5 text-[#8C8070] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#4B3F32] mb-1">
                      {t("builder.delivery.address")}
                    </label>
                    <div className="relative">
                      <textarea
                        rows={2}
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder={t("builder.city.street.building")}
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28] focus:outline-none focus:border-[#173B28]"
                      />
                      <MapPin className="w-3.5 h-3.5 text-[#8C8070] absolute left-2.5 top-3" />
                    </div>
                  </div>

                  {/* Custom Label in Modal */}
                  <div>
                    <label className="block font-bold text-[#4B3F32] mb-1 flex items-center justify-between">
                      <span>{t("builder.custom.jar.label.inscription.free")}</span>
                      <span className="text-[10px] text-[#8C8070] font-normal">{customLabel.length}/40</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        maxLength={40}
                        value={customLabel}
                        onChange={(e) => setCustomLabel(e.target.value)}
                        placeholder={t("builder.e.g.for.sarah.executive.reserve")}
                        className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28] focus:outline-none focus:border-[#173B28]"
                      />
                      <Tag className="w-3.5 h-3.5 text-[#8C8070] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  {/* Order Cost Breakdown in Modal */}
                  <div className="bg-white rounded-2xl p-3.5 border border-[#E3D9C8] space-y-1.5 font-sans-clean">
                    <div className="flex justify-between text-[#8C8070]">
                      <span>{t("builder.borosilicate.glass.vessel")}</span>
                      <span>{formatNumber(selectedJar.basePrice)} T</span>
                    </div>
                    <div className="flex justify-between text-[#8C8070]">
                      <span>{t("builder.ingredientsWeight", { weight: formatNumber(totalGrams) })}</span>
                      <span>{formatNumber(priceDetails.ingredientsPrice)} T</span>
                    </div>
                    {customLabel.trim() && (
                      <div className="flex justify-between text-xs py-1 border-t border-[#F0EAE1]">
                        <span className="text-[#8C8070]">{t("builder.custom.label")}</span>
                        <strong className="text-[#173B28]">"{customLabel.trim()}"</strong>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-[#173B28] pt-1.5 border-t border-[#F0EAE1] text-sm">
                      <span>{t("builder.total.amount")}</span>
                      <span className="text-[#245E35]">
                        {formatNumber(priceDetails.totalPrice)} {t("builder.irr")}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsCheckoutOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-white border border-[#DDD3C2] text-[#7A6D5C] font-bold text-xs hover:bg-[#F3ECE0] transition-colors cursor-pointer"
                    >
                      {t("builder.cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-2.5 rounded-xl bg-[#173B28] text-white font-bold text-xs hover:bg-[#204F36] transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      {isSubmitting ? (t("builder.submitting")) : (t("builder.confirm.place.order"))}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
