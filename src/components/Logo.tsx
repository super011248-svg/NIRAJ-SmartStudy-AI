import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { motion } from 'motion/react';
import { APP_ICON_PATH } from './SplashScreen';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  rounded?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  className = '',
  rounded = 'rounded-full',
}) => {
  const [imgError, setImgError] = useState(false);

  const sizes = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-14 h-14',
  };

  const iconSizes = {
    sm: 16,
    md: 20,
    lg: 28,
  };

  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`${sizes[size]} relative flex items-center justify-center ${rounded} bg-[#050814] p-[1.5px] shadow-lg shadow-blue-500/20 overflow-hidden shrink-0 ${className}`}
      style={{
        background:
          'linear-gradient(135deg, rgba(56,189,248,0.85) 0%, rgba(15,23,42,0.95) 52%, rgba(251,191,36,0.85) 100%)',
      }}
    >
      <div className={`w-full h-full ${rounded} overflow-hidden bg-[#050814] flex items-center justify-center`}>
        {!imgError ? (
          <img
            src={APP_ICON_PATH}
            alt="NIRAJ SmartStudy AI logo"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-600 via-slate-900 to-amber-500 text-white">
            <GraduationCap size={iconSizes[size]} />
          </div>
        )}
      </div>
    </motion.div>
  );
};
