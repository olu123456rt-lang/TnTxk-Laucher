import React, { useState } from 'react';

export const TNTXK_LOGO_URL = '/src/assets/images/tntxk_tnt_logo_1797602250208.jpg';

interface TnTxkLogoProps {
  size?: number;
  className?: string;
  roundedClass?: string;
}

export const TnTxkLogo: React.FC<TnTxkLogoProps> = ({
  size = 28,
  className = '',
  roundedClass = 'rounded-lg',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`bg-[#0e1018] border border-white/15 flex items-center justify-center shrink-0 overflow-hidden ${roundedClass} ${className}`}
        aria-label="TnTxk TNT Logo"
      >
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <rect width="64" height="64" fill="#0E1018" />
          <polygon points="32,12 52,22 32,32 12,22" fill="#EF4444" />
          <polygon points="12,22 32,32 32,54 12,44" fill="#B91C1C" />
          <polygon points="52,22 32,32 32,54 52,44" fill="#991B1B" />
          <polygon points="12,30 32,40 32,46 12,36" fill="#F8FAFC" />
          <polygon points="52,30 32,40 32,46 52,36" fill="#E2E8F0" />
          <path d="M32 16 C33 11 36 9 39 7" stroke="#D97706" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="39" cy="7" r="3" fill="#FBBF24" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={TNTXK_LOGO_URL}
      alt="TnTxk Launcher TNT"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      style={{ width: size, height: size }}
      className={`object-cover shrink-0 border border-white/15 shadow-sm bg-[#0e1018] ${roundedClass} ${className}`}
    />
  );
};
