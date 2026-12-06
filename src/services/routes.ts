export const ADMIN_TABS = ['orders', 'products', 'nuts', 'jars', 'leads', 'languages', 'appearance', 'dashboard', 'customers', 'payments', 'settings', 'gallery'] as const;
export type AdminTab = typeof ADMIN_TABS[number];

export function resolveRoute(pathname: string, hash = ''): string {
  const legacy = hash.toLowerCase().replace(/^#\/?/, '/');
  const path = (legacy === '/admin' || legacy.startsWith('/admin/') || ['/build', '/build-your-jaarmo'].includes(legacy)
    ? legacy : pathname.toLowerCase()).replace(/\/+$/, '') || '/';
  if (path === '/admin' || path.startsWith('/admin/')) {
    const tab = path.split('/')[2] as AdminTab;
    return '/admin/' + (ADMIN_TABS.includes(tab) ? tab : 'dashboard');
  }
  if(path === '/account' || ['/account/orders','/account/payments','/account/addresses'].includes(path)) return path;
  if(path.startsWith('/account/')) return '/account';
  if(path === '/gallery')return path;
  return ['/build', '/build-your-jaarmo'].includes(path) ? '/build' : '/';
}
