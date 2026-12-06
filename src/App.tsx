import {CustomerGallery} from './components/CustomerGallery';
import { CustomerProvider } from './components/CustomerAuth';
import { CustomerPanel } from './components/CustomerPanel';
import { resolveRoute } from './services/routes';
import { fetchLeads, createLead, deleteLead } from './services/sharedData';
import { useLanguage } from './language/translations';
import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ShowroomSection } from './components/ShowroomSection';
import { LeadFormSection } from './components/LeadFormSection';
import { AdminPortal } from './components/AdminPortal';
import { JarBuilder } from './components/jar-builder/JarBuilder';
import { LanguageProvider } from './language/translations';
import type { LeadSubmission, ProductVariantKey } from './types';

function AppContent() {
  const {t,lang}=useLanguage();
  const [leadError,setLeadError]=useState('');
  // Routing State
  const readRoute = () => resolveRoute(window.location.pathname, window.location.hash);
  const [currentPath, setCurrentPath] = useState<string>(readRoute);

  // Leads State
  const [leads, setLeads] = useState<LeadSubmission[]>([]);
  const [selectedLeadVariant, setSelectedLeadVariant] = useState<ProductVariantKey>('all');

  // Sync route changes
  useEffect(() => {
    const handleLocationChange = () => {
      setCurrentPath(readRoute());
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);

    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Safe router navigation helper
  const navigateTo = (route: string) => {
    setCurrentPath(route);
    window.history.pushState({}, '', route);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  useEffect(() => {
    if(!currentPath.startsWith('/admin')) { setLeads([]); return; }
    let disposed=false;
    const refresh=()=>fetchLeads().then(records=>{ if(!disposed) { setLeads(records); setLeadError(''); } }).catch(error=>{ if(!disposed) { if(error.status===401) { setLeads([]); setLeadError(''); } else setLeadError(t('storage.loadFailed')); } });
    refresh(); const timer=window.setInterval(refresh,15000);
    window.addEventListener('jaarmo_auth_changed',refresh); window.addEventListener('jaarmo_leads_updated',refresh);
    return ()=>{ disposed=true; window.clearInterval(timer); window.removeEventListener('jaarmo_auth_changed',refresh); window.removeEventListener('jaarmo_leads_updated',refresh); };
  },[currentPath,lang]);
  const handleDeleteLead=async (id: string)=>{ await deleteLead(id); setLeads(records=>records.filter(record=>record.id!==id)); };
  const handleAddManualLead=async (lead: LeadSubmission)=>{ await createLead(lead); setLeads(await fetchLeads()); };
  const handleLeadSaved=()=>{};

  const handleSelectVariantForLead = (variantKey: ProductVariantKey) => {
    setSelectedLeadVariant(variantKey);
    const leadSection = document.getElementById('contact') || document.getElementById('reserve');
    if (leadSection) {
      leadSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if(currentPath==='/gallery')return <CustomerGallery/>;
  if(currentPath.startsWith('/account')) return <CustomerPanel/>;

  // 1. If currently on /admin route:
  if (currentPath.startsWith('/admin')) {
    return (
      <>
      {leadError && <p role="alert" className="p-3 bg-red-50 text-red-900">{leadError}</p>}
      <AdminPortal
        leads={leads}
        onBackToSite={() => navigateTo('/')}
        onDeleteLead={handleDeleteLead}
        onAddManualLead={handleAddManualLead}
      />
      </>
    );
  }

  // 2. If currently on /build route ("BUILD YOUR OWN JAARMO" / "Make It Yours"):
  if (currentPath === '/build') {
    return (
      <JarBuilder
        onBackToSite={() => navigateTo('/')}
        onOrderSaved={handleLeadSaved}
      />
    );
  }

  // 3. Otherwise, render Public Showcase Website
  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full overflow-y-auto snap-y snap-mandatory scroll-smooth bg-[#FBF8F1] text-[#1D2B22] selection:bg-[#8CB84B]/30 selection:text-[#133020]">
      {/* Top Navigation */}
      <Navbar
        onAdminClick={() => navigateTo('/admin')}
        onBuildClick={() => navigateTo('/build')}
      />

      {/* Main Sections */}
      <main className="w-full">
        {/* Section 1: Hero Page */}
        <HeroSection onBuildClick={() => navigateTo('/build')} />

        {/* Section 2: Showroom Page Swapping Products + Build Your Own CTA */}
        <ShowroomSection
          onSelectVariantForLead={handleSelectVariantForLead}
          onBuildClick={() => navigateTo('/build')}
        />

        {/* Section 3: Lead Form Page */}
        <LeadFormSection
          selectedVariant={selectedLeadVariant}
          onVariantChange={(v) => setSelectedLeadVariant(v)}
          onLeadSaved={handleLeadSaved}
          onNavigateToAdmin={() => navigateTo('/admin')}
        />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <CustomerProvider><AppContent /></CustomerProvider>
    </LanguageProvider>
  );
}
