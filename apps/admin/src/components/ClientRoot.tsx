'use client';

import { use, type ReactNode } from 'react';
import { browser } from 'react-dom';

import { LanguageProvider } from '@/lib/i18n';
import { StoreProvider } from '@/lib/store';

import { ToastProvider } from './toast';

export function ClientRoot({ children }: { children: ReactNode }) {
  use(browser('The Supabase session and the language choice live in this browser (localStorage).'));
  return (
    <LanguageProvider>
      <ToastProvider>
        <StoreProvider>{children}</StoreProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
