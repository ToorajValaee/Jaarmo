import React from 'react';
import { EasyJarCustomizer } from './EasyJarCustomizer';
import type { LeadSubmission } from '../../types';

interface JarBuilderProps {
  onBackToSite: () => void;
  onOrderSaved?: (lead: LeadSubmission) => void;
}

/**
 * JarBuilder: Easy, responsive, customer-friendly Jar & Nuts Selection UI.
 * Replaced heavy 3D simulation with intuitive, modern e-commerce selection studio.
 */
export const JarBuilder: React.FC<JarBuilderProps> = ({ onBackToSite, onOrderSaved }) => {
  return (
    <EasyJarCustomizer
      onBackToSite={onBackToSite}
      onOrderSaved={onOrderSaved}
    />
  );
};

export default JarBuilder;
