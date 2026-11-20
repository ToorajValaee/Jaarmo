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
  // Routing State
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (path === '/admin' || hash === '#/admin' || hash === '#admin') {
        return '/admin';
      }
      if (
        path === '/build' ||
        path === '/build-your-jaarmo' ||
        hash === '#build' ||
        hash === '#/build' ||
        hash === '#build-your-jaarmo'
      ) {
        return '/build';
      }
    }
    return '/';
  });

  // Leads State
  const [leads, setLeads] = useState<LeadSubmission[]>([]);
  const [selectedLeadVariant, setSelectedLeadVariant] = useState<ProductVariantKey>('all');

  // Sync route changes
  useEffect(() => {
    const handleLocationChange = () => {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (path === '/admin' || hash === '#/admin' || hash === '#admin') {
        setCurrentPath('/admin');
      } else if (
        path === '/build' ||
        path === '/build-your-jaarmo' ||
        hash === '#build' ||
        hash === '#/build' ||
        hash === '#build-your-jaarmo'
      ) {
        setCurrentPath('/build');
      } else {
        setCurrentPath('/');
      }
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
    if (route === '/admin') {
      window.location.hash = '/admin';
    } else if (route === '/build') {
      window.location.hash = '/build';
    } else {
      window.location.hash = '';
    }
  };

  // Load saved leads from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('jaarmo_leads');
      if (saved) {
        setLeads(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load leads from storage:', e);
    }
  }, []);

  // Lead actions
  const handleDeleteLead = (id: string) => {
    const updated = leads.filter((l) => l.id !== id);
    setLeads(updated);
    localStorage.setItem('jaarmo_leads', JSON.stringify(updated));
  };


  const handleAddManualLead = (lead: LeadSubmission) => {
    const updated = [lead, ...leads];
    setLeads(updated);
    localStorage.setItem('jaarmo_leads', JSON.stringify(updated));
  };

  const handleLeadSaved = (newLead: LeadSubmission) => {
    setLeads((prev) => {
      const updated = [newLead, ...prev];
      localStorage.setItem('jaarmo_leads', JSON.stringify(updated));
      return updated;
    });
  };

  const handleSelectVariantForLead = (variantKey: ProductVariantKey) => {
    setSelectedLeadVariant(variantKey);
    const leadSection = document.getElementById('contact') || document.getElementById('reserve');
    if (leadSection) {
      leadSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // 1. If currently on /admin route:
  if (currentPath === '/admin') {
    return (
      <AdminPortal
        leads={leads}
        onBackToSite={() => navigateTo('/')}
        onDeleteLead={handleDeleteLead}
        onAddManualLead={handleAddManualLead}
      />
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
      <AppContent />
    </LanguageProvider>
  );
}
