import React from 'react';

/** Crisp vector country flags so Linux headless Chromium never drops emoji flags */
export const CountryFlag: React.FC<{ code: string; className?: string }> = ({
  code,
  className = 'w-4 h-3 rounded-[2px] shrink-0 overflow-hidden inline-block',
}) => {
  const c = code.toUpperCase();
  const renderFlag = () => {
    switch (c) {
      case 'CZ':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="8" fill="#FFFFFF" />
            <rect y="8" width="24" height="8" fill="#D7141A" />
            <polygon points="0,0 12,8 0,16" fill="#11457E" />
          </svg>
        );
      case 'IT':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="8" height="16" fill="#009246" />
            <rect x="8" width="8" height="16" fill="#FFFFFF" />
            <rect x="16" width="8" height="16" fill="#CE2B37" />
          </svg>
        );
      case 'PL':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="8" fill="#FFFFFF" />
            <rect y="8" width="24" height="8" fill="#DC143C" />
          </svg>
        );
      case 'ES':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="4" fill="#AA151B" />
            <rect y="4" width="24" height="8" fill="#F1BF00" />
            <rect y="12" width="24" height="4" fill="#AA151B" />
          </svg>
        );
      case 'US':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#B22234" />
            <rect y="2" width="24" height="2" fill="#FFF" />
            <rect y="6" width="24" height="2" fill="#FFF" />
            <rect y="10" width="24" height="2" fill="#FFF" />
            <rect y="14" width="24" height="2" fill="#FFF" />
            <rect width="10" height="8" fill="#3C3B6E" />
          </svg>
        );
      case 'GR':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#0D5EAF" />
            <rect y="2" width="24" height="2" fill="#FFF" />
            <rect y="6" width="24" height="2" fill="#FFF" />
            <rect y="10" width="24" height="2" fill="#FFF" />
            <rect y="14" width="24" height="2" fill="#FFF" />
            <rect width="9" height="9" fill="#0D5EAF" />
            <rect x="3.5" width="2" height="9" fill="#FFF" />
            <rect y="3.5" width="9" height="2" fill="#FFF" />
          </svg>
        );
      case 'DE':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="5.33" fill="#000" />
            <rect y="5.33" width="24" height="5.33" fill="#DD0000" />
            <rect y="10.66" width="24" height="5.34" fill="#FFCE00" />
          </svg>
        );
      case 'RS':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="5.33" fill="#C6363C" />
            <rect y="5.33" width="24" height="5.33" fill="#0C4076" />
            <rect y="10.66" width="24" height="5.34" fill="#FFF" />
          </svg>
        );
      case 'AU':
      case 'GB':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#012169" />
            <path d="M0 0L24 16M24 0L0 16" stroke="#FFF" strokeWidth="2.5" />
            <path d="M12 0V16M0 8H24" stroke="#FFF" strokeWidth="4" />
            <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="2" />
          </svg>
        );
      case 'FR':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="8" height="16" fill="#0055A4" />
            <rect x="8" width="8" height="16" fill="#FFF" />
            <rect x="16" width="8" height="16" fill="#EF4135" />
          </svg>
        );
      case 'NO':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#BA0C2F" />
            <rect x="6" width="4" height="16" fill="#FFF" />
            <rect y="6" width="24" height="4" fill="#FFF" />
            <rect x="7" width="2" height="16" fill="#00205B" />
            <rect y="7" width="24" height="2" fill="#00205B" />
          </svg>
        );
      case 'RU':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="5.33" fill="#FFF" />
            <rect y="5.33" width="24" height="5.33" fill="#0039A6" />
            <rect y="10.66" width="24" height="5.34" fill="#D52B1E" />
          </svg>
        );
      case 'KZ':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#00AFCA" />
            <circle cx="12" cy="8" r="3" fill="#FEC50C" />
          </svg>
        );
      case 'BY':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="10.6" fill="#C8313E" />
            <rect y="10.6" width="24" height="5.4" fill="#4AA657" />
          </svg>
        );
      case 'CN':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#DE2910" />
            <circle cx="6" cy="5.5" r="2.2" fill="#FFDE00" />
          </svg>
        );
      case 'JP':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#FFFFFF" />
            <circle cx="12" cy="8" r="4.5" fill="#BC002D" />
          </svg>
        );
      case 'QA':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#8A1538" />
            <rect width="7" height="16" fill="#FFFFFF" />
          </svg>
        );
      case 'NL':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="5.33" fill="#AE1C28" />
            <rect y="5.33" width="24" height="5.33" fill="#FFF" />
            <rect y="10.66" width="24" height="5.34" fill="#21468B" />
          </svg>
        );
      case 'MC':
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="8" fill="#CE1126" />
            <rect y="8" width="24" height="8" fill="#FFF" />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 24 16" className="w-full h-full">
            <rect width="24" height="16" fill="#1E293B" />
            <text x="12" y="11" textAnchor="middle" fill="#94A3B8" fontSize="8" fontWeight="bold">
              {c.slice(0, 2)}
            </text>
          </svg>
        );
    }
  };
  return (
    <span className={`${className} border border-white/15`} title={c} aria-label={c}>
      {renderFlag()}
    </span>
  );
};
