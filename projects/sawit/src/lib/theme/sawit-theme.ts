import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export interface SawitThemeTokens {
  surfaceBg?: string;
  surfaceSection?: string;
  surfaceOverlay?: string;
  borderColor?: string;
  textColor?: string;
  textMuted?: string;
  primaryColor?: string;
  hoverBg?: string;
  activeBg?: string;
  radius?: string;
}

export interface SawitConfig {
  darkModeSelector?: string;
  tokens?: {
    light?: SawitThemeTokens;
    dark?: SawitThemeTokens;
  };
}

export const SAWIT_CONFIG = new InjectionToken<SawitConfig>('SAWIT_CONFIG', {
  providedIn: 'root',
  factory: () => ({ darkModeSelector: '.dark' }),
});

/**
 * Global configuration provider for the Sawit UI library.
 */
export function provideSawit(config: SawitConfig = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: SAWIT_CONFIG,
      useValue: {
        darkModeSelector: '.dark',
        ...config,
      },
    },
  ]);
}
