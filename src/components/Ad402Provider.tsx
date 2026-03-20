'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { Ad402Config, Ad402ContextType } from '../types';
import { createDefaultConfig, validateConfig } from '../utils';

// Create the context
const Ad402Context = createContext<Ad402ContextType | null>(null);

// Provider component
export const Ad402Provider: React.FC<{
  config: Ad402Config;
  children: React.ReactNode;
}> = ({ config, children }) => {
  const defaultConfig = useMemo(
    () => createDefaultConfig(config.websiteId, config.walletAddress, config),
    [config]
  );

  const configErrors = useMemo(() => validateConfig(defaultConfig), [defaultConfig]);

  const contextValue: Ad402ContextType = {
    config: defaultConfig,
    apiBaseUrl: defaultConfig.apiBaseUrl || 'https://ad402.io'
  };

  // If there's a configuration error, show it
  if (configErrors.length > 0) {
    return (
      <div style={{
        padding: '16px',
        backgroundColor: '#fee',
        border: '1px solid #fcc',
        borderRadius: '4px',
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#c00'
      }}>
        <strong>Ad402 Configuration Error:</strong>
        <ul style={{ margin: '8px 0 0 16px', padding: 0 }}>
          {configErrors.map((configError, index) => (
            <li key={`${configError.code || 'CONFIG_ERROR'}-${index}`}>
              {configError.message}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <Ad402Context.Provider value={contextValue}>
      {children}
    </Ad402Context.Provider>
  );
};

// Hook to use the context
export const useAd402Context = (): Ad402ContextType => {
  const context = useContext(Ad402Context);
  
  if (!context) {
    throw new Error('useAd402Context must be used within an Ad402Provider');
  }
  
  return context;
};

// Hook to get configuration
export const useAd402Config = (): Ad402Config => {
  const { config } = useAd402Context();
  return config;
};

// Hook to get API base URL
export const useAd402Api = (): string => {
  const { apiBaseUrl } = useAd402Context();
  return apiBaseUrl;
};
