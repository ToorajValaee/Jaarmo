import {GalleryManager} from './GalleryManager';
import { CommerceAdmin } from './CommerceAdmin';
import { resolveRoute, type AdminTab } from '../services/routes';
import { AppearanceManager } from './AppearanceManager';
import { BrandLogo } from './BrandLogo';
import { uploadImage, hasLegacyData, importLegacyData } from '../services/sharedData';
import { orderFilters, orderFilterValue } from '../services/orderFilters';
import { LanguageManager } from './LanguageManager';
import { LocalizedEditor } from './LocalizedEditor';
import { catalogBase, migrateRecord, localizeRecord, type LocalizedRecord } from '../language/catalog';
import { getLanguageSettings } from '../language/store';
import React, { useState, useEffect } from 'react';
import {
  Lock,
  ArrowLeft,
  Phone,
  Calendar,
  FileSpreadsheet,
  Trash2,
  Search,
  LogOut,
  Copy,
  Check,
  Plus,
  ShoppingBag,
  Edit2,
  Tag,
  MapPin,
  MessageSquare,
  Upload,
  Image as ImageIcon
} from 'lucide-react';
import { useLanguage } from '../language/translations';
import { CatalogManager } from '../services/catalogManager';
import type { LeadSubmission, ProductVariant, ProductVariantKey } from '../types';
import type { IngredientDefinition, JarDefinition } from '../types/builder';

interface AdminPortalProps {
  leads: LeadSubmission[];
  onBackToSite: () => void;
  onDeleteLead: (leadId: string) => Promise<void> | void;
  onAddManualLead: (lead: LeadSubmission) => Promise<void> | void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  leads,
  onBackToSite,
  onDeleteLead,
  onAddManualLead
}) => {
  const { lang, isRtl, formatNumber, t: tr } = useLanguage();
  const locale = lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar-SA' : 'en-US';

  const emptyLocale = (): LocalizedRecord => ({ defaultLanguage: getLanguageSettings().defaultLanguage, translations: {} });
  const [productLocale, setProductLocale] = useState<LocalizedRecord>(emptyLocale);
  const [nutLocale, setNutLocale] = useState<LocalizedRecord>(emptyLocale);
  const [jarLocale, setJarLocale] = useState<LocalizedRecord>(emptyLocale);
  const [imagePending,setImagePending] = useState(0);
  const [catalogError, setCatalogError] = useState('');

  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginPending, setLoginPending] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [accountMessage, setAccountMessage] = useState('');
  const [importPending, setImportPending] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const [accountPending, setAccountPending] = useState(false);

  useEffect(() => {
    let disposed = false;
    const check = () => fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store' })
      .then(response => { if (!disposed) setIsAuthenticated(response.ok); })
      .catch(() => { if (!disposed) setIsAuthenticated(false); });
    check();
    const timer = window.setInterval(check, 60000);
    window.addEventListener('focus', check);
    return () => { disposed = true; window.clearInterval(timer); window.removeEventListener('focus', check); };
  }, []);
  // Admin Active Tab: 'orders' | 'products' | 'nuts' | 'jars' | 'leads' | 'languages'
  const readTab = (): AdminTab => window.location
    ? resolveRoute(window.location.pathname, window.location.hash).split('/')[2] as AdminTab || 'dashboard'
    : 'dashboard';
  const [activeTab, updateTab] = useState<AdminTab>(readTab);
  const setActiveTab = (tab: AdminTab) => {
    window.history.pushState({}, '', '/admin/' + tab);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };
  useEffect(() => {
    const sync = () => updateTab(readTab());
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener('hashchange', sync); };
  }, []);


  // Leads & Orders filters
  const [filterCollection, setFilterCollection] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);

  // Products Catalog State (live in Showroom)
  const [productsList, setProductsList] = useState<ProductVariant[]>(() => CatalogManager.getProducts());
  const [editingProduct, setEditingProduct] = useState<ProductVariant | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [prodFormId, setProdFormId] = useState('');
  const [prodFormPrice, setProdFormPrice] = useState<number>(0);
  const [prodFormImageUrl, setProdFormImageUrl] = useState('');
  const [prodFormGalleryImages, setProdFormGalleryImages] = useState<string[]>([]);
  const [prodFormTags, setProdFormTags] = useState('');
  const [prodFormAccentColor, setProdFormAccentColor] = useState('#D4AF37');

  // Nuts, Packaging & Categories Catalog State (synchronized via CatalogManager)
  const [nutsList, setNutsList] = useState<IngredientDefinition[]>(() => CatalogManager.getNuts());
  const [jarsList, setJarsList] = useState<JarDefinition[]>(() => CatalogManager.getJars());
  const [categoriesList, setCategoriesList] = useState<string[]>(() => CatalogManager.getCategories());

  // Edit / Add Nut Modal
  const [editingNut, setEditingNut] = useState<IngredientDefinition | null>(null);
  const [isAddingNut, setIsAddingNut] = useState(false);
  const [nutFormPricePerGram, setNutFormPricePerGram] = useState<number>(0);
  const [nutFormBulkDensity, setNutFormBulkDensity] = useState<number>(0.60);
  const [nutFormColor, setNutFormColor] = useState('#8CB84B');
  const [nutFormImageUrl, setNutFormImageUrl] = useState('');
  const [nutFormCategory, setNutFormCategory] = useState<string>('آجیل و مغزها');
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [showAddCategoryInline, setShowAddCategoryInline] = useState(false);

  // Edit / Add Packaging & Vessels Modal
  const [editingJar, setEditingJar] = useState<JarDefinition | null>(null);
  const [isAddingJar, setIsAddingJar] = useState(false);
  const [jarFormPackagingType, setJarFormPackagingType] = useState<string>('jar');
  const [jarFormUsableVolumeMl, setJarFormUsableVolumeMl] = useState<number>(800);
  const [jarFormCapacity, setJarFormCapacity] = useState<number>(500);
  const [jarFormBasePrice, setJarFormBasePrice] = useState<number>(0);
  const [jarFormImageUrl, setJarFormImageUrl] = useState('');

  // Manual Add Lead Modal State
  const [isAddingLead, setIsAddingLead] = useState(false);
  const [newMobile, setNewMobile] = useState('');
  const [newVariant, setNewVariant] = useState<ProductVariantKey>('');
  const [newNotes, setNewNotes] = useState('');

  // Selected Order Drawer / Modal for Inspection

  // Synchronize catalog updates
  useEffect(() => {
    return CatalogManager.subscribe(() => {
      setProductsList(CatalogManager.getProducts());
      setNutsList(CatalogManager.getNuts());
      setJarsList(CatalogManager.getJars());
      setCategoriesList(CatalogManager.getCategories());
    });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginPending(true);
    setLoginError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        setLoginError(tr(response.status === 429 ? 'admin.auth.rateLimit' : 'admin.invalid.username.or.password'));
        return;
      }
      setIsAuthenticated(true);
      window.dispatchEvent(new Event('jaarmo_auth_changed'));
      setPassword('');
    } catch { setLoginError(tr('admin.auth.unavailable')); }
    finally { setLoginPending(false); }
  };

  const handleLogout = async () => {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}',
      });
      if (!response.ok && response.status !== 401) throw new Error('Logout failed');
      setIsAuthenticated(false);
      window.dispatchEvent(new Event('jaarmo_auth_changed'));
      setShowAccount(false);
      setCurrentPassword('');
      setNewPassword('');
    } catch { window.alert(tr('admin.auth.unavailable')); }
  };

  const handleCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountPending(true);
    setAccountMessage('');
    try {
      const response = await fetch('/api/auth/credentials', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, username: newUsername, password: newPassword }),
      });
      setAccountMessage(tr(response.ok ? 'admin.auth.saved' : response.status === 429 ? 'admin.auth.rateLimit' : 'admin.auth.updateFailed'));
      if (response.ok) { setCurrentPassword(''); setNewPassword(''); }
    } catch { setAccountMessage(tr('admin.auth.unavailable')); }
    finally { setAccountPending(false); }
  };
  // Compress uploaded images before storing them in the server image bucket.
  const compressImageFile = (file: File, maxDim: number, callback: (dataUrl: string) => void) => {
    setImagePending(count=>count+1);
    const persist = async (dataUrl: string) => {
      try { callback(await uploadImage(await (await fetch(dataUrl)).blob())); }
      catch { window.alert(tr('storage.uploadFailed')); }
      finally { setImagePending(count=>count-1); }
    };
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          // Keep alpha for transparent PNG/WebP/GIF artwork. JPEG is lossy and
          // makes a transparent product cutout appear on a solid background.
          void persist(file.type === 'image/jpeg' ? canvas.toDataURL('image/jpeg', 0.85) : canvas.toDataURL('image/png'));
        } else {
          void persist(e.target?.result as string);
        }
      };
      img.onerror = () => { setImagePending(count=>count-1); window.alert(tr('storage.uploadFailed')); };
      img.src = e.target?.result as string;
    };
    reader.onerror = () => { setImagePending(count=>count-1); window.alert(tr('storage.uploadFailed')); };
    reader.readAsDataURL(file);
  };

  // Product Management Actions (Showroom Packages)
  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressImageFile(file, 800, (dataUrl) => {
      setProdFormImageUrl(dataUrl);
    });
  };
  const handleProductGalleryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, Math.max(0, 12 - prodFormGalleryImages.length));
    for (const file of files) compressImageFile(file, 1200, dataUrl => setProdFormGalleryImages(current => [...current, dataUrl].slice(0,12)));
    e.target.value = '';
  };

  const handleOpenNewProduct = () => {
    setProductLocale(emptyLocale());
    setCatalogError('');
    setEditingProduct(null);
    setProdFormId(`jar-${Date.now().toString().slice(-5)}`);
    setProdFormPrice(0);
    setProdFormImageUrl('');
    setProdFormGalleryImages([]);
    setProdFormTags('');
    setProdFormAccentColor('#D4AF37');
    setIsAddingProduct(true);
  };

  const handleOpenEditProduct = (prod: ProductVariant) => {
    setProductLocale(migrateRecord(prod));
    setCatalogError('');
    setEditingProduct(prod);
    setProdFormId(prod.id);
    setProdFormPrice(prod.price || 0);
    setProdFormImageUrl(prod.imageUrl || prod.defaultImage || '');
    setProdFormGalleryImages(prod.galleryImages || []);
    setProdFormTags((prod.tags || []).join(', '));
    setProdFormAccentColor(prod.accentColor || '#D4AF37');
    setIsAddingProduct(false);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (imagePending) { setCatalogError(tr('storage.uploading')); return; }
    const content = catalogBase(productLocale);
    if (!content.name.trim()) { setCatalogError(tr('language.requiredName')); return; }

    const id = editingProduct ? editingProduct.id : (prodFormId.trim() || `jar-${Date.now()}`);

    const updatedProduct: ProductVariant = {
      ...editingProduct,
      id,
      ...content,
      slug: id,
      price: Number(prodFormPrice) || 0,
      imageUrl: prodFormImageUrl.trim(),
      defaultImage: prodFormImageUrl.trim(),
      galleryImages: prodFormGalleryImages,
      tags: [...new Set(prodFormTags.split(',').map(tag=>tag.trim()).filter(Boolean))].slice(0,20),
      accentColor: prodFormAccentColor.trim() || '#D4AF37'
    };

    try { await CatalogManager.upsertProduct(updatedProduct); } catch { setCatalogError(tr('storage.saveFailed')); return; }
    setEditingProduct(null);
    setIsAddingProduct(false);
  };

  const handleDeleteProduct = async (id: string) => {
    if (window.confirm(tr("admin.are.you.sure.you.want.to.delete.this.product.from.the.showroom"))) {
      try { await CatalogManager.deleteProduct(id); } catch { window.alert(tr('storage.saveFailed')); return; }
    }
  };

  // Nut Management Actions
  const handleNutImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressImageFile(file, 640, (dataUrl) => {
      setNutFormImageUrl(dataUrl);
    });
  };

  const handleOpenEditNut = (nut: IngredientDefinition) => {
    setNutLocale(migrateRecord(nut));
    setCatalogError('');
    setEditingNut(nut);
    setNutFormPricePerGram(nut.pricePerGram);
    setNutFormBulkDensity(nut.bulkDensity && nut.bulkDensity > 0 ? nut.bulkDensity : 0.60);
    setNutFormColor(nut.visual?.color || '#8CB84B');
    setNutFormImageUrl(nut.imageUrl || '');
    setNutFormCategory(nut.category || categoriesList[0] || 'آجیل و مغزها');
    setShowAddCategoryInline(false);
    setNewCategoryInput('');
    setIsAddingNut(false);
  };

  const handleOpenNewNut = () => {
    setNutLocale(emptyLocale());
    setCatalogError('');
    setEditingNut(null);
    setNutFormPricePerGram(0);
    setNutFormBulkDensity(0.60);
    setNutFormColor('#8CB84B');
    setNutFormImageUrl('');
    setNutFormCategory(categoriesList[0] || 'آجیل و مغزها');
    setShowAddCategoryInline(false);
    setNewCategoryInput('');
    setIsAddingNut(true);
  };

  const handleSaveNut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (imagePending) { setCatalogError(tr('storage.uploading')); return; }
    const content = catalogBase(nutLocale);
    if (!content.name.trim()) { setCatalogError(tr('language.requiredName')); return; }

    const id = editingNut ? editingNut.id : `nut-${Date.now()}`;
    const updated: IngredientDefinition = {
      id,
      ...content,
      pricePerGram: Number(nutFormPricePerGram) || 0,
      bulkDensity: Number(nutFormBulkDensity) > 0 ? Number(nutFormBulkDensity) : 0.60,
      incrementGrams: 10,
      imageUrl: nutFormImageUrl.trim() || undefined,
      category: nutFormCategory.trim() || 'آجیل و مغزها',
      visual: {
        color: nutFormColor || '#8CB84B',
        roughness: 0.6,
        metalness: 0.05,
        scaleMin: 0.85,
        scaleMax: 1.15,
        restitution: 0.2,
        friction: 0.6,
        density: 1.0,
        piecesPer50g: 8
      }
    };

    try { await CatalogManager.upsertNut(updated); } catch { setCatalogError(tr('storage.saveFailed')); return; }
    setEditingNut(null);
    setIsAddingNut(false);
  };

  const handleDeleteNut = async (nutId: string) => {
    if (window.confirm(tr("admin.are.you.sure.you.want.to.remove.this.nut.from.the.customer.selection"))) {
      try { await CatalogManager.deleteNut(nutId); } catch { window.alert(tr('storage.saveFailed')); return; }
    }
  };

  const handleAddCategoryInline = async () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed) return;
    try { await CatalogManager.addCategory(trimmed); } catch { window.alert(tr('storage.saveFailed')); return; }
    setCategoriesList(CatalogManager.getCategories());
    setNutFormCategory(trimmed);
    setNewCategoryInput('');
    setShowAddCategoryInline(false);
  };

  const handleDeleteCategory = async (catToDelete: string) => {
    if (window.confirm(`Delete category "${catToDelete}"?`)) {
      try { await CatalogManager.deleteCategory(catToDelete); } catch { window.alert(tr('storage.saveFailed')); return; }
      const remaining = CatalogManager.getCategories();
      setCategoriesList(remaining);
      if (nutFormCategory === catToDelete) {
        setNutFormCategory(remaining[0] || 'آجیل و مغزها');
      }
    }
  };

  // Packaging & Vessels Management Actions
  const handleOpenNewJar = () => {
    setJarLocale(emptyLocale());
    setCatalogError('');
    setEditingJar(null);
    setJarFormPackagingType('jar');
    setJarFormUsableVolumeMl(800);
    setJarFormCapacity(500);
    setJarFormBasePrice(0);
    setJarFormImageUrl('');
    setIsAddingJar(true);
  };

  const handleOpenEditJar = (jar: JarDefinition) => {
    setJarLocale(migrateRecord(jar));
    setCatalogError('');
    setEditingJar(jar);
    setJarFormPackagingType(jar.packagingType || 'jar');
    setJarFormUsableVolumeMl(jar.usableVolumeMl && jar.usableVolumeMl > 0 ? jar.usableVolumeMl : (jar.capacityGrams ? Math.round(jar.capacityGrams / 0.6) : 800));
    setJarFormCapacity(jar.capacityGrams || 500);
    setJarFormBasePrice(jar.basePrice || 0);
    setJarFormImageUrl(jar.imageUrl || '');
    setIsAddingJar(false);
  };

  const handleJarImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressImageFile(file, 640, (dataUrl) => {
      setJarFormImageUrl(dataUrl);
    });
  };

  const handleSaveJar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (imagePending) { setCatalogError(tr('storage.uploading')); return; }
    const content = catalogBase(jarLocale);
    if (!content.name.trim()) { setCatalogError(tr('language.requiredName')); return; }

    const id = editingJar ? editingJar.id : `packaging-${Date.now()}`;
    const updated: JarDefinition = {
      ...(editingJar || {}),
      id,
      ...content,
      packagingType: jarFormPackagingType,
      usableVolumeMl: Number(jarFormUsableVolumeMl) || 800,
      capacityGrams: Number(jarFormCapacity) || 500,
      basePrice: Number(jarFormBasePrice) || 0,
      imageUrl: jarFormImageUrl.trim() || undefined
    };

    try { await CatalogManager.upsertJar(updated); } catch { setCatalogError(tr('storage.saveFailed')); return; }
    setEditingJar(null);
    setIsAddingJar(false);
  };

  const handleDeleteJar = async (id: string) => {
    if (window.confirm(tr("admin.are.you.sure.you.want.to.delete.this.packaging.option"))) {
      try { await CatalogManager.deleteJar(id); } catch { window.alert(tr('storage.saveFailed')); return; }
    }
  };

  // Orders vs Inquiries separation
  const customerOrders = leads.filter(l =>
    l.orderType === 'custom_jar' ||
    l.orderType === 'prefilled_jar' ||
    l.orderType === 'single_nut_jar' ||
    l.totalPrice !== undefined
  );
  const showroomLeads = leads.filter(l =>
    l.orderType !== 'custom_jar' &&
    l.orderType !== 'prefilled_jar' &&
    l.orderType !== 'single_nut_jar' &&
    l.totalPrice === undefined
  );

  // Filter & Search Leads
  const filteredOrders = customerOrders.filter((l) => {
    const matchesCollection = filterCollection === 'all' || orderFilterValue(l) === filterCollection;

    const matchesSearch =
      l.mobile.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (l.fullName && l.fullName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (l.shippingAddress && l.shippingAddress.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (l.notes && l.notes.toLowerCase().includes(searchQuery.toLowerCase())) ||
      l.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCollection && matchesSearch;
  });

  const filteredShowroomLeads = showroomLeads.filter((l) => {
    const matchesSearch =
      l.mobile.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (l.fullName && l.fullName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (l.notes && l.notes.toLowerCase().includes(searchQuery.toLowerCase())) ||
      l.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  // Export CSV
  const handleExportCSV = () => {
    if (leads.length === 0) return;

    const headers = ['Record ID', 'Type', 'Mobile Number', 'Customer Name', 'Jar Size / Variant', 'Total Grams', 'Total Price', 'Shipping Address', 'Custom Label', 'Created At', 'Notes'];
    const rows = leads.map((l) => [
      `"${l.id}"`,
      `"${l.orderType || 'showroom_lead'}"`,
      `"${l.mobile}"`,
      `"${l.fullName || 'Member'}"`,
      `"${l.jarName || l.variantInterest}"`,
      `"${l.totalGrams || ''}"`,
      `"${l.totalPrice || ''}"`,
      `"${(l.shippingAddress || '').replace(/"/g, '""')}"`,
      `"${(l.customLabel || '').replace(/"/g, '""')}"`,
      `"${new Date(l.createdAt).toLocaleString(locale)}"`,
      `"${(l.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `jaarmo_records_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Copy all phone numbers for broadcast SMS
  const handleCopyAllNumbers = () => {
    if (leads.length === 0) return;
    const numbers = leads.map((l) => l.mobile.trim()).filter(Boolean).join(', ');
    navigator.clipboard.writeText(numbers);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMobile.trim()) return;

    const manualLead: LeadSubmission = {
      id: `JM-${crypto.randomUUID()}`,
      mobile: newMobile.trim(),
      countryCode: '',
      fullName: 'Direct Contact',
      variantInterest: newVariant || 'general',
      inquiryType: 'vip_reserve',
      notes: newNotes.trim() || 'Admin manual entry',
      createdAt: new Date().toISOString(),
      status: 'new'
    };

    try { await onAddManualLead(manualLead); } catch { window.alert(tr('storage.saveFailed')); return; }
    setNewMobile('');
    setNewNotes('');
    setIsAddingLead(false);
  };

  // If NOT authenticated, show Login Screen
  if (!isAuthenticated) {
    return (
      <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen w-full bg-[#FAF7F2] text-[#1D2B22] flex flex-col justify-between p-4 sm:p-6 font-display">
        <div className="max-w-md mx-auto w-full flex items-center justify-between py-2">
          <button
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 text-xs font-display text-[#6B5E4F] hover:text-[#173B28] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{tr("admin.back.to.jaarmo.store")}</span>
          </button>
          <span className="text-[11px] font-bold text-[#968977] uppercase tracking-wider">
            {tr("admin.protected.admin.route")}
          </span>
        </div>

        {/* Login Card */}
        <div className="max-w-md mx-auto w-full my-auto">
          <div className="card-cream-warm rounded-3xl p-6 sm:p-8 border-2 border-[#DFD6C5] shadow-xl text-center relative overflow-hidden">
            <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#7DB04B]/15 blur-2xl pointer-events-none" />

            <div className="w-14 h-14 rounded-2xl bg-[#173B28] text-[#FBF8F1] flex items-center justify-center mx-auto mb-4 shadow-md">
              <Lock className="w-7 h-7 text-[#7DB04B]" />
            </div>

            <h1 className="text-3xl font-bold text-[#173B28] tracking-tight mb-1">
              {tr("admin.admin.portal")}
            </h1>
            <p className="text-xs text-[#7B705F] mb-6">
              {tr("admin.sign.in.to.manage.custom.jar.orders.roasted.nuts.catalog.and.prices")}
            </p>

            <form onSubmit={handleLogin} className="space-y-3.5 text-start">
              <div>
                <label className="block text-xs font-bold text-[#4B3F32] mb-1.5 ml-1">
                  {tr("admin.username")}
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={tr("admin.username")}
                  autoComplete="username"
                  className="w-full px-4 py-3 rounded-2xl bg-white border border-[#D5CBBC] text-sm text-[#173B28] focus:outline-none focus:border-[#173B28] shadow-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4B3F32] mb-1.5 ml-1">
                  {tr("admin.password")}
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-2xl bg-white border border-[#D5CBBC] text-sm text-[#173B28] focus:outline-none focus:border-[#173B28] shadow-xs"
                />
              </div>

              {loginError && (
                <div className="p-2.5 rounded-xl bg-[#FDEDEC] border border-[#F5B7B1] text-[#922B21] text-xs font-medium">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginPending}
                className="w-full py-3.5 rounded-2xl btn-forest text-white font-bold text-sm tracking-wide shadow-md hover:scale-[1.01] active:scale-98 transition-transform mt-2 cursor-pointer"
              >
                {tr("admin.sign.in.to.admin")}
              </button>
            </form>

          </div>
        </div>

        <div className="max-w-md mx-auto w-full text-center py-2 text-[11px] text-[#998D7B]">
          <span>{tr("admin.jaarmo.store.manager.powered.by.badje.ir")}</span>
        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="admin-portal min-h-screen w-full bg-[#FAF7F2] text-[#1D2B22] font-display text-sm flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-[#FBF8F1]/95 backdrop-blur-md border-b border-[#E8DFD0] px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToSite}
              className="w-9 h-9 rounded-xl bg-white border border-[#DDD3C2] hover:bg-[#EFE7D8] text-[#173B28] flex items-center justify-center transition-colors"
              title={tr("admin.return.to.public.store")}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg sm:text-xl text-[#173B28] tracking-tight">
                  {tr("admin.jaarmo.admin")}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EBF3E8] border border-[#BCD8B6] text-[#245E35] text-[11px] font-bold">
                  {formatNumber(customerOrders.length)} {tr("admin.orders")} · {formatNumber(productsList.length)} {tr("admin.products")} · {formatNumber(nutsList.length)} {tr("admin.nuts")}
                </span>
              </div>
              <span className="text-[10px] text-[#8C8070] font-sans-clean">
                {tr("admin.production.catalog.orders.price.management.system")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { setShowAccount(!showAccount); setAccountMessage(''); }} className="px-3 py-2 rounded-xl border border-[#D5CBBC] text-xs font-bold cursor-pointer">
              {tr('admin.auth.account')}
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-[#D5CBBC] hover:bg-[#F3ECE0] text-[#7A6E5D] hover:text-[#C0392B] text-xs font-bold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{tr("admin.log.out")}</span>
            </button>
          </div>
        </div>
      </header>

      {imagePending > 0 && <p role="status" className="p-3 text-center">{tr('storage.uploading')}</p>}
      {hasLegacyData() && <section className="mx-auto my-3 w-full max-w-xl rounded-xl border border-[#D5CBBC] bg-white p-4 text-sm">
        <p>{tr('storage.importHelp')}</p>
        <button type="button" disabled={importPending} onClick={async () => {
          setImportPending(true); setImportMessage('');
          try { await importLegacyData(); setImportMessage(tr('storage.imported')); window.dispatchEvent(new Event('jaarmo_leads_updated')); }
          catch { setImportMessage(tr('storage.saveFailed')); }
          finally { setImportPending(false); }
        }} className="btn-forest px-4 py-2 mt-3 rounded-xl disabled:opacity-50">{tr('storage.import')}</button>
        {importMessage && <p role="status" className="mt-2">{importMessage}</p>}
      </section>}

      {showAccount && (
        <form onSubmit={handleCredentials} className="mx-auto my-4 w-full max-w-md p-5 bg-white border border-[#D5CBBC] rounded-2xl space-y-3">
          <h2 className="font-bold">{tr('admin.auth.account')}</h2>
          <label className="block text-sm">{tr('admin.auth.currentPassword')}
            <input type="password" autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className="block w-full border rounded-xl px-3 py-2 mt-1" />
          </label>
          <label className="block text-sm">{tr('admin.auth.newUsername')}
            <input autoComplete="username" required maxLength={100} value={newUsername} onChange={e => setNewUsername(e.target.value)} className="block w-full border rounded-xl px-3 py-2 mt-1" />
          </label>
          <label className="block text-sm">{tr('admin.auth.newPassword')}
            <input type="password" autoComplete="new-password" required minLength={12} maxLength={1024} value={newPassword} onChange={e => setNewPassword(e.target.value)} className="block w-full border rounded-xl px-3 py-2 mt-1" />
          </label>
          <p className="text-xs">{tr('admin.auth.passwordHelp')}</p>
          {accountMessage && <p role="status" className="text-sm">{accountMessage}</p>}
          <button type="submit" disabled={accountPending} className="btn-forest px-4 py-2 rounded-xl cursor-pointer">{tr('admin.auth.save')}</button>
        </form>
      )}

      <div className="flex-1 w-full max-w-[1600px] mx-auto lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="bg-[#173B28] text-white lg:min-h-screen p-4 lg:p-6">
        <div className="mb-1"><BrandLogo size="sm" variant="light" /></div><p className="text-xs text-white/60 mb-5">{tr('commerce.management')}</p>
        <nav className="grid min-w-0 grid-cols-3 gap-1.5 sm:grid-cols-4 lg:sticky lg:top-24 lg:flex lg:flex-col" aria-label={tr('commerce.management')}>
          {(['dashboard','orders','customers','payments','products','nuts','jars','leads','settings','languages','appearance','gallery'] as const).map(tab=><button key={tab} onClick={()=>setActiveTab(tab)} aria-current={activeTab===tab?'page':undefined} className={`min-w-0 text-start px-2.5 py-2 rounded-xl text-xs leading-snug break-words transition-colors lg:px-3 lg:py-2 ${activeTab===tab?'bg-[#8CB84B] text-[#173B28] font-bold':'text-white/80 hover:bg-white/10'}`}>{tr('commerce.'+tab)}</button>)}
        </nav>
      </aside>

      {/* Main Admin Content */}
      <main className="min-w-0 flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 space-y-6">

        {(['dashboard','customers','payments','settings'] as const).map(mode=>activeTab===mode&&<CommerceAdmin key={mode} mode={mode}/>)}
        {activeTab==='orders'&&<CommerceAdmin mode="orders"/>}
        {/* ========================================================= */}
        {/* TAB 1: CUSTOMER ORDERS MANAGEMENT                         */}
        {/* ========================================================= */}
        {activeTab === 'orders' && (
          <details className="space-y-6"><summary className="cursor-pointer font-bold">{tr('commerce.orderDetails')}</summary><div className="space-y-6 animate-fadeIn">
            {/* KPI Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="card-cream-warm rounded-2xl p-4 border border-[#E3D9C8] shadow-2xs">
                <span className="text-[#7F7464] text-xs mb-1 block">{tr("admin.total.jar.orders")}</span>
                <div className="text-2xl sm:text-3xl font-bold text-[#173B28] font-sans-clean">
                  {customerOrders.length}
                </div>
              </div>

              <div className="card-cream-warm rounded-2xl p-4 border border-[#E3D9C8] shadow-2xs">
                <span className="text-[#7F7464] text-xs mb-1 block">{tr("admin.orders.value")}</span>
                <div className="text-xl sm:text-2xl font-bold text-[#245E35] font-sans-clean">
                  {customerOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0).toLocaleString(locale)} <span className="text-xs">{tr("admin.t")}</span>
                </div>
              </div>

              <div className="card-cream-warm rounded-2xl p-4 border border-[#E3D9C8] shadow-2xs">
                <span className="text-[#7F7464] text-xs mb-1 block">{tr("admin.custom.inscriptions")}</span>
                <div className="text-2xl sm:text-3xl font-bold text-[#173B28] font-sans-clean">
                  {customerOrders.filter(o => o.customLabel).length}
                </div>
              </div>

              <div className="card-cream-warm rounded-2xl p-4 border border-[#E3D9C8] shadow-2xs">
                <span className="text-[#7F7464] text-xs mb-1 block">{tr("admin.pending.dispatch")}</span>
                <div className="text-2xl sm:text-3xl font-bold text-[#A06010] font-sans-clean">
                  {customerOrders.filter(o => o.status === 'new').length}
                </div>
              </div>
            </div>

            {/* Actions, Filters & Search */}
            <div className="card-cream-warm rounded-2xl p-4 border border-[#E3D9C8] shadow-xs space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9A8D7B]" />
                  <input
                    type="text"
                    placeholder={tr("admin.search.orders.by.customer.name.phone.address.or.id")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-[#D5CBBC] text-[#173B28] placeholder-[#9A8D7B] focus:outline-none focus:border-[#173B28]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportCSV}
                    disabled={customerOrders.length === 0}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#173B28] hover:bg-[#1E4D34] text-white font-bold transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#7DB04B]" />
                    <span>{tr("admin.export.csv")}</span>
                  </button>
                </div>
              </div>

              {/* Collection Type Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E8DFD0]">
                <span className="text-[#8C8070] font-bold text-[11px] mr-1">{tr("admin.filter.type")}</span>
                {orderFilters(customerOrders, tr).map((chip) => {
                  const isActive = filterCollection === chip.id;
                  return (
                    <button
                      key={chip.id}
                      onClick={() => setFilterCollection(chip.id)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-[#173B28] text-white border-[#173B28]'
                          : 'bg-white text-[#7A6D5C] border-[#DDD3C2] hover:bg-[#F3ECE0]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Orders Table */}
            <div className="card-cream-warm rounded-2xl border border-[#E3D9C8] shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E8DFD0] flex items-center justify-between text-xs font-bold text-[#6D6151]">
                <span>{tr("admin.customer.jar.orders")}{filteredOrders.length})</span>
                <span className="text-[#998C7B] font-normal">{tr("admin.real.customer.purchases.from.customizer")}</span>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="p-12 text-center text-[#8C8070]">
                  <ShoppingBag className="w-10 h-10 text-[#D0C4B4] mx-auto mb-2" />
                  <p className="font-bold text-base text-[#173B28]">{tr("admin.no.orders.found")}</p>
                  <p className="text-xs text-[#998D7C] mt-1">
                    {tr("admin.when.customers.pick.jars.and.place.orders.in.the.customizer.they.will.appear.right.here.with.full.details")}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EBE2D3]">
                  {filteredOrders.map((order) => {
                    const cleanPhone = order.mobile.replace(/\D/g, '');

                    return (
                      <div
                        key={order.id}
                        className="p-5 hover:bg-white/60 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        {/* Order Header / Customer info */}
                        <div className="space-y-2 flex-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-bold text-base text-[#173B28]">
                              {order.fullName}
                            </span>
                            <span className="font-mono text-xs font-bold text-[#245E35] bg-[#EBF3E8] px-2.5 py-0.5 rounded-full border border-[#BCD8B6]">
                              {order.mobile}
                            </span>
                            <span className="text-[11px] font-mono text-[#8C8070] bg-white px-2 py-0.5 rounded-md border border-[#E3D9C9]">
                              {order.id}
                            </span>

                            <span>{orderFilters([order], tr)[1]?.label}</span>

                            <span className="text-xs font-bold text-[#173B28] bg-[#F7F4EC] px-2.5 py-0.5 rounded-md border border-[#E0D7C6]">
                              {order.jarName || tr("admin.custom.jar")} ({order.totalGrams}g)
                            </span>
                          </div>

                          {/* Order Specs */}
                          <div className="flex flex-wrap items-center gap-4 text-xs text-[#7A6D5C]">
                            <div className="flex items-center gap-1 font-sans-clean">
                              <Calendar className="w-3.5 h-3.5 text-[#9A8D7B]" />
                              <span>{new Date(order.createdAt).toLocaleDateString(locale)} · {new Date(order.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>

                            {order.totalPrice && (
                              <div className="flex items-center gap-1 font-bold text-[#245E35]">
                                <span>{tr("admin.total")} {order.totalPrice.toLocaleString(locale)} {tr("admin.toman")}</span>
                              </div>
                            )}

                            {order.customLabel && (
                              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-[#DDD3C2] text-[#173B28]">
                                <Tag className="w-3 h-3 text-[#8CB84B]" />
                                <span>{tr("orders.label")} {order.customLabel}</span>
                              </div>
                            )}
                            {order.customLabelImageKey&&<a href={'/api/admin/commerce/orders/'+encodeURIComponent(order.id)+'/label-image'} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded border border-[#DDD3C2] bg-white px-2 py-1 text-[#173B28]"><img src={'/api/admin/commerce/orders/'+encodeURIComponent(order.id)+'/label-image'} alt="Customer label artwork" className="h-10 w-10 rounded object-cover"/><span>Label image</span></a>}
                          </div>

                          {/* Address & Ingredients Summary */}
                          {order.shippingAddress && (
                            <div className="flex items-start gap-1.5 text-xs text-[#6B5E4F]">
                              <MapPin className="w-3.5 h-3.5 text-[#9A8D7B] shrink-0 mt-0.5" />
                              <span className="font-sans-clean">{order.shippingAddress}</span>
                            </div>
                          )}

                          {order.ingredientsBreakdown && order.ingredientsBreakdown.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-1">
                              {order.ingredientsBreakdown.map((item) => (
                                <span
                                  key={item.id}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-[#DDD3C2] text-[#173B28]"
                                >
                                  {item.persianName || item.name}: <strong className="text-[#245E35]">{item.grams}g</strong>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Order Actions */}
                        <div className="flex items-center gap-2 shrink-0">
                          {cleanPhone && (
                            <a
                              href={`https://wa.me/${cleanPhone}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EAF3E7] hover:bg-[#D5EBD1] text-[#245E35] border border-[#BCD8B6] text-xs font-bold transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-[#2E7D32]" />
                              <span>WhatsApp</span>
                            </a>
                          )}

                          <a
                            href={`tel:${order.mobile}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F3ECE0] text-[#173B28] border border-[#D5CBBC] text-xs font-bold transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#7DB04B]" />
                            <span>{tr("admin.call")}</span>
                          </a>

                          <button
                            onClick={() => { void Promise.resolve(onDeleteLead(order.id)).catch(() => window.alert(tr('storage.saveFailed'))); }}
                            className="p-1.5 rounded-xl text-[#A09383] hover:text-[#C0392B] hover:bg-[#FDEDEC] transition-colors cursor-pointer"
                            title={tr("admin.delete.order")}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div></details>
        )}

        {/* ========================================================= */}
        {/* TAB 2: SHOWROOM PRODUCTS & PACKAGES                       */}
        {/* ========================================================= */}
        {activeTab === 'products' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Section Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-[#E3D9C8] shadow-xs">
              <div>
                <h3 className="font-bold text-lg text-[#173B28]">
                  {tr("admin.showroom.products.luxury.packages")}
                </h3>
                <p className="text-xs text-[#7A6D5C] mt-0.5">
                  {tr("admin.products.listed.here.appear.in.the.live.store.showroom.carousel.with.dynamic.images.prices.and.descriptions")}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenNewProduct}
                  className="px-4 py-2 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span>{tr("admin.add.new.product")}</span>
                </button>
              </div>
            </div>

            {/* Products Grid */}
            {productsList.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-[#E3D9C8] shadow-xs">
                <div className="w-16 h-16 rounded-2xl bg-[#FAF7F2] border border-[#DDD3C2] flex items-center justify-center text-3xl mx-auto mb-3 shadow-inner">
                  🏺
                </div>
                <h4 className="font-bold text-base text-[#173B28] mb-1">
                  {tr("admin.no.showroom.products.added.yet")}
                </h4>
                <p className="text-xs text-[#7A6D5C] max-w-md mx-auto mb-5 leading-relaxed">
                  {tr("admin.your.store.is.clean.with.0.products.add.your.products.with.high.resolution.photos.prices.ingredients.and.descriptions.to.show.in.the.live.showroom")}
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={handleOpenNewProduct}
                    className="px-5 py-2.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#8CB84B]" />
                    <span>{tr("admin.create.first.product")}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {productsList.map((record) => {
                  const prod = localizeRecord(record, lang);
                  return (
                    <div
                      key={prod.id}
                      className="p-5 rounded-2xl bg-white border border-[#E3D9C8] shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow group"
                    >
                      <div>
                        {/* Big Image Showcase */}
                        <div className="w-full h-44 rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#DDD3C2] mb-3 relative flex items-center justify-center">
                          {prod.imageUrl ? (
                            <img
                              src={prod.imageUrl}
                              alt={prod.name}
                              className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300 drop-shadow-sm"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-3xl text-[#8C8070]">
                              <span>🏺</span>
                              <span className="text-[10px] text-[#8C8070] mt-1 font-bold">{tr("admin.no.photo")}</span>
                            </div>
                          )}

                          {/* Accent badge */}
                          {prod.accentColor && (
                            <span
                              className="absolute top-2 left-2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs"
                              style={{ backgroundColor: prod.accentColor }}
                              title="Accent color"
                            />
                          )}

                          {prod.weight && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs text-white text-[10px] font-sans-clean font-bold">
                              {prod.weight}
                            </span>
                          )}
                        </div>

                        <div className="mb-2">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-bold text-base text-[#173B28] leading-tight">
                              {prod.name}
                            </h4>
                            <span className="text-xs font-bold text-[#245E35] font-sans-clean bg-[#EBF3E8] px-2 py-0.5 rounded-md shrink-0">
                              {prod.price ? `${prod.price.toLocaleString(locale)} T` : tr("admin.price.on.request")}
                            </span>
                          </div>

                          {prod.subtitle && (
                            <span className="text-[11px] text-[#A06D34] italic block mt-0.5">
                              {prod.subtitle}
                            </span>
                          )}
                          {!!prod.tags?.length&&<div className="mt-2 flex flex-wrap gap-1">{prod.tags.map(tag=><span key={tag} className="rounded-full bg-[#EBF3E8] px-2 py-0.5 text-[10px] font-semibold text-[#375A34]">{tag}</span>)}</div>}
                        </div>

                        {/* Description */}
                        <p className="text-xs text-[#7A6D5C] line-clamp-2 leading-relaxed mb-3">
                          {prod.description}
                        </p>

                        {/* Ingredients Pills */}
                        {prod.ingredients && prod.ingredients.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {prod.ingredients.map((ing) => (
                              <span
                                key={ing}
                                className="px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#E3D9C8] text-[#173B28] text-[10px] font-medium"
                              >
                                {ing}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Product Actions */}
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F0EAE1]">
                        <span className="text-[10px] text-[#9A8D7B] font-mono">
                          {tr("admin.id")} {prod.id}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleDeleteProduct(prod.id)}
                            className="px-2.5 py-1.5 rounded-xl text-[#A09383] hover:text-[#C0392B] hover:bg-[#FDEDEC] text-xs font-bold transition-colors cursor-pointer"
                          >
                            {tr("admin.delete")}
                          </button>
                          <button
                            onClick={() => handleOpenEditProduct(record)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DA] text-[#173B28] border border-[#DDD3C2] text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-[#8CB84B]" />
                            <span>{tr("admin.edit")}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: MANAGE NUTS & PRICES                               */}
        {/* ========================================================= */}
        {activeTab === 'nuts' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Section Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-[#E3D9C8] shadow-xs">
              <div>
                <h3 className="font-bold text-lg text-[#173B28]">
                  {tr("admin.roasted.nuts.catalog.live.price.list")}
                </h3>
                <p className="text-xs text-[#7A6D5C] mt-0.5">
                  {tr("admin.any.price.updates.here.immediately.reflect.on.the.customer.jar.customizer.and.billing.calculations")}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenNewNut}
                  className="px-4 py-2 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span>{tr("admin.add.new.nut")}</span>
                </button>
              </div>
            </div>

            {/* Nuts Grid */}
            {nutsList.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-[#E3D9C8] shadow-xs">
                <div className="w-16 h-16 rounded-2xl bg-[#FAF7F2] border border-[#DDD3C2] flex items-center justify-center text-3xl mx-auto mb-3 shadow-inner">
                  🌰
                </div>
                <h4 className="font-bold text-base text-[#173B28] mb-1">
                  {tr("admin.no.nuts.added.yet")}
                </h4>
                <p className="text-xs text-[#7A6D5C] max-w-md mx-auto mb-5 leading-relaxed">
                  {tr("admin.your.raw.nuts.catalog.is.empty.add.your.varieties.with.their.prices.per.gram.photos.categories.and.bulk.densities")}
                </p>
                <button
                  onClick={handleOpenNewNut}
                  className="px-5 py-2.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-all shadow-sm flex items-center gap-2 mx-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span>{tr("admin.add.first.nut")}</span>
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {nutsList.map((record) => {
                  const nut = localizeRecord(record, lang);
                const pricePer50g = nut.pricePerGram * 50;
                const pricePerKg = nut.pricePerGram * 1000;
                const density = nut.bulkDensity && nut.bulkDensity > 0 ? nut.bulkDensity : 0.60;

                return (
                  <div
                    key={nut.id}
                    className="p-5 rounded-2xl bg-white border border-[#E3D9C8] shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
                  >
                    <div>
                      {/* BIG Nut Image Showcase */}
                      <div className="w-full h-36 rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#DDD3C2] mb-3 relative flex items-center justify-center group">
                        {nut.imageUrl ? (
                          <img
                            src={nut.imageUrl}
                            alt={nut.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-3xl text-[#8C8070]">
                            <span>🌰</span>
                            <span className="text-[10px] text-[#8C8070] mt-1 font-sans-clean font-bold">{tr("admin.no.photo")}</span>
                          </div>
                        )}

                        {/* Category Tag on Photo */}
                        {nut.category && (
                          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#173B28]/85 text-white text-[10px] font-bold">
                            {nut.category}
                          </div>
                        )}

                        {/* Quick upload photo button on card */}
                        <label
                          className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/75 hover:bg-black text-white text-[10px] font-bold cursor-pointer transition-colors shadow-sm flex items-center gap-1"
                          title={tr("admin.upload.new.image.for.this.nut")}
                        >
                          <Upload className="w-3 h-3" />
                          <span>{nut.imageUrl ? 'Change' : tr("admin.upload")}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              compressImageFile(file, 640, (dataUrl) => {
                                void CatalogManager.upsertNut({ ...nut, imageUrl: dataUrl }).catch(() => window.alert(tr('storage.saveFailed')));
                              });
                            }}
                          />
                        </label>
                      </div>

                      {/* Nut Top Info */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <h4 className="font-bold text-base text-[#173B28] leading-tight">
                            {nut.name}
                          </h4>

                          {nut.origin && (
                            <span className="text-[10px] text-[#9A8D7B] italic">
                              {nut.origin}
                            </span>
                          )}
                        </div>

                        <span
                          className="w-4 h-4 rounded-full border border-black/10 shrink-0 mt-0.5"
                          style={{ backgroundColor: nut.visual?.color || '#8CB84B' }}
                          title={tr("admin.color.theme")}
                        />
                      </div>

                      <p className="text-xs text-[#7A6D5C] line-clamp-2 leading-relaxed mb-3">
                        {nut.description}
                      </p>

                      {/* Pricing Table & Density */}
                      <div className="bg-[#FAF7F2] p-3 rounded-xl border border-[#E8DFD0] space-y-1.5 text-xs mb-4 font-sans-clean">
                        <div className="flex justify-between">
                          <span className="text-[#8C8070]">{tr("admin.bulk.density")}</span>
                          <strong className="text-[#245E35] font-mono">{density.toFixed(2)} g/ml</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#8C8070]">{tr("admin.price.per.gram")}</span>
                          <strong className="text-[#173B28]">{nut.pricePerGram.toLocaleString(locale)} Toman</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#8C8070]">{tr("admin.price.per.50g")}</span>
                          <strong className="text-[#245E35]">{pricePer50g.toLocaleString(locale)} Toman</strong>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-[#E8DFD0]">
                          <span className="text-[#8C8070]">{tr("admin.price.per.1kg")}</span>
                          <strong className="text-[#173B28]">{pricePerKg.toLocaleString(locale)} Toman</strong>
                        </div>
                      </div>
                    </div>

                    {/* Nut Action Controls */}
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F0EAE1]">
                      <button
                        onClick={() => handleDeleteNut(nut.id)}
                        className="px-3 py-1.5 rounded-xl text-[#A09383] hover:text-[#C0392B] hover:bg-[#FDEDEC] text-xs font-bold transition-colors cursor-pointer"
                      >
                        {tr("admin.delete")}
                      </button>
                      <button
                        onClick={() => handleOpenEditNut(record)}
                        className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DA] text-[#173B28] border border-[#DDD3C2] text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-[#8CB84B]" />
                        <span>{tr("admin.edit.change.price")}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: MANAGE PACKAGING & VESSELS                         */}
        {/* ========================================================= */}
        {activeTab === 'jars' && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-[#E3D9C8] shadow-xs">
              <div>
                <h3 className="font-bold text-lg text-[#173B28]">
                  {tr("admin.packaging.vessels.catalog")}
                </h3>
                <p className="text-xs text-[#7A6D5C] mt-0.5">
                  {tr("admin.manage.all.packaging.types.glass.jars.wooden.gift.boxes.craft.pouches.tin.cans.usable.volume.ml.and.base.prices")}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenNewJar}
                  className="px-4 py-2 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span>{tr("admin.add.new.packaging")}</span>
                </button>
              </div>
            </div>

            {jarsList.length === 0 ? (
              <div className="p-12 text-center bg-white rounded-3xl border border-[#E3D9C8] shadow-xs">
                <div className="w-16 h-16 rounded-2xl bg-[#FAF7F2] border border-[#DDD3C2] flex items-center justify-center text-3xl mx-auto mb-3 shadow-inner">
                  📦
                </div>
                <h4 className="font-bold text-base text-[#173B28] mb-1">
                  {tr("admin.no.packaging.vessels.added.yet")}
                </h4>
                <p className="text-xs text-[#7A6D5C] max-w-md mx-auto mb-5 leading-relaxed">
                  {tr("admin.your.packaging.catalog.is.currently.empty.add.your.containers.jars.gift.boxes.pouches.or.tins.along.with.their.usable.volume.ml.and.base.prices")}
                </p>
                <button
                  onClick={handleOpenNewJar}
                  className="px-5 py-2.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-all shadow-sm flex items-center gap-2 mx-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#8CB84B]" />
                  <span>{tr("admin.add.first.packaging")}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {jarsList.map((record) => {
                  const jar = localizeRecord(record, lang);
                  const typeLabel =
                    jar.packagingType === 'box' ? tr("admin.wooden.box") :
                    jar.packagingType === 'pouch' ? tr("admin.pouch") :
                    jar.packagingType === 'tin' ? tr("admin.tin.can") :
                    jar.packagingType === 'custom' ? tr("admin.custom") : tr("admin.glass.jar");

                  const typeIcon =
                    jar.packagingType === 'box' ? '🎁' :
                    jar.packagingType === 'pouch' ? '🛍️' :
                    jar.packagingType === 'tin' ? '🥫' :
                    jar.packagingType === 'custom' ? '✨' : '🏺';

                  const volumeMl = jar.usableVolumeMl && jar.usableVolumeMl > 0 ? jar.usableVolumeMl : (jar.capacityGrams ? Math.round(jar.capacityGrams / 0.6) : 800);

                  return (
                    <div
                      key={jar.id}
                      className="p-5 rounded-2xl bg-white border border-[#E3D9C8] shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
                    >
                      <div>
                        {/* Packaging Visual preview */}
                        {jar.imageUrl ? (
                          <div className="w-full h-32 rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#DDD3C2] mb-3">
                            <img src={jar.imageUrl} alt={jar.name} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-full h-24 rounded-xl bg-[#FAF7F2] border border-[#DDD3C2] mb-3 flex items-center justify-center text-3xl">
                            {typeIcon}
                          </div>
                        )}

                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-base text-[#173B28]">
                                {jar.name}
                              </h4>
                              <span className="px-2 py-0.5 rounded-md bg-[#FAF0DC] text-[#8C6D23] text-[10px] font-bold">
                                {typeLabel}
                              </span>
                            </div>

                            {jar.tagline && (
                              <span className="text-[11px] text-[#9A8D7B] italic block mt-0.5">
                                {jar.tagline}
                              </span>
                            )}
                          </div>
                        </div>

                        {jar.description && (
                          <p className="text-xs text-[#7A6D5C] line-clamp-2 leading-relaxed mb-3">
                            {jar.description}
                          </p>
                        )}

                        <div className="bg-[#FAF7F2] p-3 rounded-xl border border-[#E8DFD0] text-xs font-sans-clean space-y-1.5 mb-4">
                          <div className="flex justify-between">
                            <span className="text-[#8C8070]">{tr("admin.usable.volume")}</span>
                            <strong className="text-[#245E35] font-mono">{volumeMl} ml</strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#8C8070]">{tr("admin.nominal.capacity")}</span>
                            <strong className="text-[#173B28]">{jar.capacityGrams || 500} Grams</strong>
                          </div>
                          <div className="flex justify-between pt-1 border-t border-[#E8DFD0]">
                            <span className="text-[#8C8070]">{tr("admin.base.packaging.price")}</span>
                            <strong className="text-[#173B28]">{jar.basePrice.toLocaleString(locale)} Toman</strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F0EAE1]">
                        <button
                          onClick={() => handleDeleteJar(jar.id)}
                          className="px-3 py-1.5 rounded-xl text-[#A09383] hover:text-[#C0392B] hover:bg-[#FDEDEC] text-xs font-bold transition-colors cursor-pointer"
                        >
                          {tr("admin.delete")}
                        </button>
                        <button
                          onClick={() => handleOpenEditJar(record)}
                          className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DA] text-[#173B28] border border-[#DDD3C2] text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-[#8CB84B]" />
                          <span>{tr("admin.edit")}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: SHOWROOM LEADS VAULT                               */}
        {/* ========================================================= */}
        {activeTab === 'leads' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Filter & Actions Bar */}
            <div className="card-cream-warm rounded-2xl p-4 border border-[#E3D9C8] shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9A8D7B]" />
                <input
                  type="text"
                  placeholder={tr("admin.search.showroom.leads.by.phone.or.notes")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-white border border-[#D5CBBC] text-[#173B28] placeholder-[#9A8D7B] focus:outline-none focus:border-[#173B28]"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyAllNumbers}
                  disabled={showroomLeads.length === 0}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#D5CBBC] hover:bg-[#F3ECE0] text-[#173B28] font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {copiedAll ? <Check className="w-3.5 h-3.5 text-[#2E7D32]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{tr("admin.copy.numbers")}</span>
                </button>

                <button
                  onClick={() => setIsAddingLead(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAF3E7] hover:bg-[#DDEED8] text-[#245E35] border border-[#BCD8B6] font-bold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr("admin.add.lead")}</span>
                </button>
              </div>
            </div>

            {/* Leads Table */}
            <div className="card-cream-warm rounded-2xl border border-[#E3D9C8] shadow-xs overflow-hidden">
              <div className="divide-y divide-[#EBE2D3]">
                {filteredShowroomLeads.map((lead) => {
                  const cleanPhone = lead.mobile.replace(/\D/g, '');
                  return (
                    <div
                      key={lead.id}
                      className="p-4 sm:p-5 hover:bg-white/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base sm:text-lg text-[#173B28]">
                            {lead.mobile}
                          </span>
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#EBF3E8] border border-[#CDE3C7] text-[#1B4332] font-bold uppercase">
                            {lead.variantInterest || tr('leads.general')}
                          </span>
                          <span className="text-[11px] font-mono text-[#9C8F7E] bg-white px-2 py-0.5 rounded-md border border-[#E3D9C9]">
                            {lead.id}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#7F7363]">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#A59784]" />
                            <span>{new Date(lead.createdAt).toLocaleDateString(locale)}</span>
                          </div>
                          {lead.notes && (
                            <span className="italic text-[#8A7C6A]">"{lead.notes}"</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {cleanPhone && (
                          <a
                            href={`https://wa.me/${cleanPhone}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EAF3E7] hover:bg-[#D5EBD1] text-[#245E35] border border-[#BCD8B6] text-xs font-bold transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#2E7D32]" />
                            <span>WhatsApp</span>
                          </a>
                        )}

                        <a
                          href={`tel:${lead.mobile}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F3ECE0] text-[#173B28] border border-[#D5CBBC] text-xs font-bold transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#7DB04B]" />
                          <span>{tr("admin.call")}</span>
                        </a>

                        <button
                          onClick={() => { void Promise.resolve(onDeleteLead(lead.id)).catch(() => window.alert(tr('storage.saveFailed'))); }}
                          className="p-1.5 rounded-xl text-[#A09383] hover:text-[#C0392B] hover:bg-[#FDEDEC] transition-colors cursor-pointer"
                          title={tr("admin.delete.lead")}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: BRAND & LOGO ASSETS                                */}
        {/* ========================================================= */}
        {activeTab === 'languages' && <LanguageManager />}
        {activeTab === 'appearance' && <AppearanceManager />}
        {activeTab === 'gallery' && <GalleryManager/>}

      </main>
      </div>

      {/* MODAL: ADD / EDIT SHOWROOM PRODUCT */}
      {(editingProduct || isAddingProduct) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="card-cream-warm rounded-3xl p-6 border-2 border-[#DED4C4] shadow-2xl max-w-lg w-full animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD0] mb-3">
              <div>
                <h3 className="text-xl font-bold text-[#173B28]">
                  {editingProduct ? tr("admin.edit.showroom.product") : tr("admin.add.new.showroom.product")}
                </h3>
                <p className="text-xs text-[#7B705F]">
                  {tr("admin.configure.product.details.for.the.showroom.carousel.and.public.catalog")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setIsAddingProduct(false);
                }}
                className="w-8 h-8 rounded-full bg-white border border-[#DDD3C2] hover:bg-[#F3ECE0] flex items-center justify-center text-[#7A6D5C] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5 text-xs text-start max-h-[75vh] overflow-y-auto pr-1">
              {catalogError && <p role="alert">{catalogError}</p>}
              <LocalizedEditor value={productLocale} onChange={setProductLocale} fields={["name","description","subtitle","tagline","origin","ingredients","weight"]} />
              {/* Product Photography / Image */}
              <div>
                <label className="block font-bold text-[#4B3F32] mb-1">
                  {tr("admin.product.image.upload.or.enter.file.path")}
                </label>
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF7F2] border border-[#DDD3C2]">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-white border border-[#DDD3C2] flex items-center justify-center shrink-0">
                    {prodFormImageUrl ? (
                      <img
                        src={prodFormImageUrl}
                        alt="Preview"
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <div className="text-center text-[#8C8070] text-xs">
                        <ImageIcon className="w-6 h-6 mx-auto mb-0.5 text-[#B3A694]" />
                        <span>{tr("admin.no.image")}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs">
                      <Upload className="w-3.5 h-3.5 text-[#8CB84B]" />
                      <span>{tr("admin.upload.product.photo")}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleProductImageUpload}
                      />
                    </label>

                    <div className="relative">
                      <input
                        type="text"
                        placeholder={tr("admin.or.enter.image.path.e.g.images.products.daily.png")}
                        value={prodFormImageUrl}
                        onChange={(e) => setProdFormImageUrl(e.target.value)}
                        className="w-full px-2.5 py-1 rounded-lg bg-white border border-[#DDD3C2] text-[11px] text-[#173B28] focus:outline-none focus:border-[#173B28]"
                      />
                    </div>

                  </div>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-[#E8DFD0] bg-[#FAF7F2] p-3">
                <label className="block font-bold text-[#4B3F32]">{tr('admin.productTags')} <span className="font-normal text-[#8C8070]">({tr('admin.productTagsHint')})</span>
                  <input value={prodFormTags} onChange={e=>setProdFormTags(e.target.value)} placeholder="New, Best seller, Gift" className="mt-1 w-full rounded-xl border border-[#DDD3C2] bg-white px-3 py-2" />
                </label>
                <div>
                  <p className="mb-1 font-bold text-[#4B3F32]">{tr('admin.productGallery')} ({prodFormGalleryImages.length}/12)</p>
                  <div className="flex flex-wrap gap-2">
                    {prodFormGalleryImages.map((url,index)=><div key={url+index} className="relative h-16 w-16 overflow-hidden rounded-lg border bg-white"><img src={url} alt={`Gallery ${index+1}`} className="h-full w-full object-cover"/><button type="button" onClick={()=>setProdFormGalleryImages(current=>current.filter((_,i)=>i!==index))} aria-label="Remove image" className="absolute end-0 top-0 rounded-bl bg-white/90 px-1 text-red-700">×</button></div>)}
                    {prodFormGalleryImages.length<12&&<label className="flex h-16 cursor-pointer items-center rounded-lg border border-dashed px-3 text-center text-[11px] text-[#587043]">Upload gallery images<input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={handleProductGalleryUpload}/></label>}
                  </div>
                  <p className="mt-1 text-[10px] text-[#8C8070]">{tr('admin.productGalleryHint')}</p>
                </div>
              </div>

              {/* Price & Weight */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3F32] mb-1">
                    {tr("admin.price")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    required
                    value={prodFormPrice}
                    onChange={(e) => setProdFormPrice(Number(e.target.value))}
                    placeholder="680000"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28] focus:outline-none focus:border-[#173B28]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3F32] mb-1">
                    {tr("admin.accent.color")}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={prodFormAccentColor}
                      onChange={(e) => setProdFormAccentColor(e.target.value)}
                      className="w-8 h-8 rounded-lg border border-[#DDD3C2] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={prodFormAccentColor}
                      onChange={(e) => setProdFormAccentColor(e.target.value)}
                      placeholder="#D4AF37"
                      className="flex-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28]"
                    />
                  </div>
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8DFD0]">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setIsAddingProduct(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-white border border-[#DDD3C2] hover:bg-[#F3ECE0] text-[#7A6D5C] text-xs font-bold transition-colors cursor-pointer"
                >
                  {tr("admin.cancel")}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                >
                  {editingProduct ? tr("admin.save.changes") : tr("admin.create.product")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT NUT */}
      {(editingNut || isAddingNut) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="card-cream-warm rounded-3xl p-6 border-2 border-[#DED4C4] shadow-2xl max-w-md w-full animate-fadeIn">
            <h3 className="text-xl font-bold text-[#173B28] mb-1">
              {editingNut ? tr("admin.edit.nut.price") : tr("admin.add.new.nut.to.catalog")}
            </h3>
            <p className="text-xs text-[#7B705F] mb-4">
              {tr("admin.set.customer.facing.names.and.prices.per.gram.in.iranian.toman")}
            </p>

            <form onSubmit={handleSaveNut} className="space-y-3.5 text-xs text-start max-h-[75vh] overflow-y-auto pr-1">
              {catalogError && <p role="alert">{catalogError}</p>}
              <LocalizedEditor value={nutLocale} onChange={setNutLocale} fields={["name","description","origin"]} />
              {/* Photo Upload & Preview */}
              <div>
                <label className="block font-bold text-[#4B3F32] mb-1">
                  {tr("admin.nut.photography.image.upload.or.url")}
                </label>
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FAF7F2] border border-[#DDD3C2]">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-white border border-[#DDD3C2] flex items-center justify-center shrink-0">
                    {nutFormImageUrl ? (
                      <img
                        src={nutFormImageUrl}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center text-[#8C8070] text-xs">
                        <ImageIcon className="w-6 h-6 mx-auto mb-0.5 text-[#B3A694]" />
                        <span>{tr("admin.no.image")}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#173B28] hover:bg-[#204F36] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs">
                      <Upload className="w-3.5 h-3.5 text-[#8CB84B]" />
                      <span>{tr("admin.upload.image.file")}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleNutImageUpload}
                      />
                    </label>

                    <div className="relative">
                      <input
                        type="text"
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        placeholder={tr("admin.or.paste.image.url.here")}
                        value={nutFormImageUrl}
                        onChange={(e) => setNutFormImageUrl(e.target.value)}
                        className="w-full px-2.5 py-1 rounded-lg bg-white border border-[#DDD3C2] text-[11px] text-[#173B28] focus:outline-none focus:border-[#173B28]"
                      />
                    </div>

                    {nutFormImageUrl && (
                      <button
                        type="button"
                        onClick={() => setNutFormImageUrl('')}
                        className="text-[10px] text-[#C0392B] hover:underline cursor-pointer"
                      >
                        {tr("admin.remove.photo")}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-[#4B3F32]">
                      {tr("admin.category")}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowAddCategoryInline(!showAddCategoryInline)}
                      className="text-[10px] text-[#245E35] font-bold hover:underline cursor-pointer"
                    >
                      {showAddCategoryInline ? 'بستن' : '+ افزودن دسته'}
                    </button>
                  </div>

                  {showAddCategoryInline ? (
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <input
                        type="text"
                        placeholder={tr("admin.label.168")}
                        value={newCategoryInput}
                        onChange={(e) => setNewCategoryInput(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DDD3C2] text-xs text-[#173B28] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCategoryInline}
                        className="px-2.5 py-1.5 rounded-lg bg-[#173B28] text-white text-[11px] font-bold"
                      >
                        {tr("admin.label.93")}
                      </button>
                    </div>
                  ) : null}

                  <div className="flex items-center gap-1">
                    <select
                      value={nutFormCategory}
                      onChange={(e) => setNutFormCategory(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28] focus:outline-none focus:border-[#173B28]"
                    >
                      {categoriesList.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    {categoriesList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(nutFormCategory)}
                        className="p-2 rounded-xl bg-white border border-[#DDD3C2] hover:bg-[#FDEDEC] text-[#A09383] hover:text-[#C0392B] text-xs"
                        title={tr("admin.delete.selected.category")}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Bulk Density & Pricing */}
              <div className="grid grid-cols-2 gap-3 bg-[#FAF7F2] p-3 rounded-2xl border border-[#DDD3C2]">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="nut-bulk-density" className="block font-bold text-[#173B28] text-xs">
                      {tr("admin.bulk.density")}
                    </label>
                  </div>
                  <div dir="ltr" className="flex overflow-hidden rounded-xl border border-[#DDD3C2] bg-white focus-within:border-[#173B28]">
                    <input
                      id="nut-bulk-density"
                      type="number"
                      dir="ltr"
                      required
                      min={0.1}
                      max={2.5}
                      step={0.01}
                      value={nutFormBulkDensity}
                      onChange={(e) => setNutFormBulkDensity(Number(e.target.value))}
                      className="min-w-0 flex-1 bg-transparent px-3 py-2 text-left text-xs font-mono font-bold text-[#245E35] focus:outline-none"
                    />
                    <span dir="ltr" className="flex shrink-0 items-center border-s border-[#E8E1D4] px-2.5 text-[10px] font-sans-clean font-bold text-[#8C8070]">g/ml</span>
                  </div>
                  <span className="mt-1.5 block text-[10px] leading-4 text-[#8C8070]">
                    {tr("admin.label.95")}
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-[#173B28] text-xs mb-1">
                    {tr("admin.price.per.gram")}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={nutFormPricePerGram}
                    onChange={(e) => setNutFormPricePerGram(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs font-bold text-[#245E35] focus:outline-none focus:border-[#173B28]"
                  />
                  <span className="text-[10px] text-[#8C8070] block mt-1">
                    {tr("admin.label.97")} {(nutFormPricePerGram * 50).toLocaleString(locale)} تومان
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#4B3F32] mb-1">
                  {tr("admin.accent.color")}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={nutFormColor}
                    onChange={(e) => setNutFormColor(e.target.value)}
                    className="w-8 h-8 rounded-lg cursor-pointer border-0 p-0"
                  />
                  <span className="font-mono text-xs text-[#7A6D5C]">{nutFormColor}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingNut(null);
                    setIsAddingNut(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-white border border-[#D5CBBC] text-[#695D4D] font-bold hover:bg-[#F3ECE0] transition-colors"
                >
                  {tr("admin.cancel")}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#173B28] text-white font-bold hover:bg-[#204F36] transition-colors shadow-xs cursor-pointer"
                >
                  {tr("admin.save.nut")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT PACKAGING & VESSELS */}
      {(editingJar || isAddingJar) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
          <div className="card-cream-warm rounded-3xl p-6 border-2 border-[#DED4C4] shadow-2xl max-w-lg w-full animate-fadeIn my-8">
            <h3 className="text-xl font-bold text-[#173B28] mb-1">
              {isAddingJar ? tr("admin.add.new.packaging") : `${tr("admin.edit.packaging")} ${editingJar?.name || ''}`}
            </h3>
            <p className="text-xs text-[#7B705F] mb-4">
              {tr("admin.enter.vessel.or.packaging.usable.volume.ml.and.base.prices.for.capacity.calculations")}
            </p>

            <form onSubmit={handleSaveJar} className="space-y-3.5 text-xs text-start">
              {catalogError && <p role="alert">{catalogError}</p>}
              <LocalizedEditor value={jarLocale} onChange={setJarLocale} fields={["name","description","tagline"]} />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3F32] mb-1">
                    {tr("admin.packaging.type")}
                  </label>
                  <select
                    value={jarFormPackagingType}
                    onChange={(e) => setJarFormPackagingType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28] focus:outline-none focus:border-[#173B28]"
                  >
                    <option value="jar">{tr("admin.glass.jar")}</option>
                    <option value="box">{tr("admin.wooden.gift.box")}</option>
                    <option value="pouch">{tr("admin.kraft.pouch")}</option>
                    <option value="tin">{tr("admin.tin.can")}</option>
                    <option value="custom">{tr("admin.custom")}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#245E35] mb-1">
                    {tr("admin.usable.volume.ml")}
                  </label>
                  <input
                    type="number"
                    required
                    min={50}
                    step={10}
                    value={jarFormUsableVolumeMl}
                    onChange={(e) => setJarFormUsableVolumeMl(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs font-mono font-bold text-[#245E35] focus:outline-none focus:border-[#173B28]"
                  />
                  <span className="text-[10px] text-[#8C8070] block mt-0.5 leading-tight">
                    {tr("admin.label.110")}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3F32] mb-1">
                    {tr("admin.base.packaging.price")}
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={jarFormBasePrice}
                    onChange={(e) => setJarFormBasePrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs font-bold text-[#245E35] focus:outline-none focus:border-[#173B28]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3F32] mb-1">
                    {tr("admin.nominal.capacity")}
                  </label>
                  <input
                    type="number"
                    required
                    min={50}
                    step={25}
                    value={jarFormCapacity}
                    onChange={(e) => setJarFormCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs font-bold text-[#173B28] focus:outline-none focus:border-[#173B28]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#4B3F32] mb-1">
                  {tr("admin.packaging.image")}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={tr("admin.url.or.upload.image")}
                    value={jarFormImageUrl}
                    onChange={(e) => setJarFormImageUrl(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#DDD3C2] text-xs text-[#173B28] focus:outline-none focus:border-[#173B28]"
                  />
                  <label className="px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DA] text-[#173B28] border border-[#DDD3C2] text-xs font-bold cursor-pointer transition-colors flex items-center gap-1 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{tr("admin.upload")}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleJarImageUpload}
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingJar(null);
                    setIsAddingJar(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-white border border-[#D5CBBC] text-[#695D4D] font-bold hover:bg-[#F3ECE0] transition-colors"
                >
                  {tr("admin.cancel")}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#173B28] text-white font-bold hover:bg-[#204F36] transition-colors shadow-xs cursor-pointer"
                >
                  {tr("admin.save.packaging")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Add Lead Modal */}
      {isAddingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="card-cream-warm rounded-3xl p-6 border-2 border-[#DED4C4] shadow-2xl max-w-md w-full animate-fadeIn">
            <h3 className="text-xl font-bold text-[#173B28] mb-1">
              {tr("admin.add.manual.lead")}
            </h3>
            <p className="text-xs text-[#7B705F] mb-4">
              {tr("admin.enter.customer.mobile.number.directly.into.the.registry")}
            </p>

            <form onSubmit={handleCreateLead} className="space-y-3.5 text-start text-xs font-display">
              <div>
                <label className="block font-bold text-[#4B3F32] mb-1 ml-1">
                  {tr("admin.mobile.number")}
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+1 (555) 000-0000 or 0912..."
                  value={newMobile}
                  onChange={(e) => setNewMobile(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#D5CBBC] text-sm text-[#173B28] focus:outline-none focus:border-[#173B28]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#4B3F32] mb-1 ml-1">
                  {tr("admin.variant.interest")}
                </label>
                <select
                  value={newVariant}
                  onChange={(e) => setNewVariant(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D5CBBC] text-[#173B28] font-bold focus:outline-none"
                >
                  <option value="">{tr('leads.general')}</option>
                  {productsList.map(product => <option key={product.id} value={product.id}>{localizeRecord(product, lang).name}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#4B3F32] mb-1 ml-1">
                  {tr("admin.notes.optional")}
                </label>
                <input
                  type="text"
                  placeholder={tr("admin.inquiry.details.address.or.notes")}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#D5CBBC] text-xs text-[#173B28] focus:outline-none focus:border-[#173B28]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingLead(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-[#D5CBBC] text-[#695D4D] font-bold hover:bg-[#F3ECE0] transition-colors"
                >
                  {tr("admin.cancel")}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl btn-forest text-white font-bold shadow-xs transition-transform active:scale-95"
                >
                  {tr("admin.save.lead")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Footer */}
      <footer className="hidden border-t border-[#E8DFD0] py-3 px-4 text-center text-xs text-[#8C8070] sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 sm:px-8">
        <span>© {new Date().getFullYear()} Jaarmo Nuts Admin System</span>
        <a
          href="https://badje.ir"
          target="_blank"
          rel="noreferrer"
          className="text-[#173B28] font-bold hover:underline"
        >
          Powered by badje.ir
        </a>
      </footer>

    </div>
  );
};
