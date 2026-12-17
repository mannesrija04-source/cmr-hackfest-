import type { LanguageCode } from '../types';
import { en, type TranslationDict } from './en';
import { hi } from './hi';
import { kn } from './kn';
import { ml } from './ml';
import { mr } from './mr';
import { ta } from './ta';
import { te } from './te';

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  en,
  te,
  hi,
  ta,
  kn,
  ml,
  mr,
};

export function formatMessage(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return Object.entries(params).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template,
  );
}
