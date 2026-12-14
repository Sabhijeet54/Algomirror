'use client';

import { createContext, useContext } from 'react';
import { DEFAULT_BRAND_NAME } from './brand-name';

/** The company name of the domain the page was opened on (set once by the root layout). */
const BrandNameContext = createContext<string>(DEFAULT_BRAND_NAME);

export const BrandNameProvider = BrandNameContext.Provider;

export function useBrandName(): string {
  return useContext(BrandNameContext);
}
