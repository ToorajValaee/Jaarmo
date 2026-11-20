import type { LeadSubmission } from '../types';
export function orderFilterValue(order: LeadSubmission): string {
  return order.orderType || order.orderCategory || order.variantInterest;
}
export function orderFilters(orders: LeadSubmission[], t: (key: string) => string) {
  const known = new Set(['custom_jar', 'prefilled_jar', 'single_nut_jar', 'catalog_inquiry', 'showroom_lead']);
  return [{ id: 'all', label: t('orders.all') }, ...Array.from(new Set(orders.map(orderFilterValue).filter(Boolean))).map(id => ({
    id, label: known.has(id) ? t('orders.type.' + id) : id,
  }))];
}
