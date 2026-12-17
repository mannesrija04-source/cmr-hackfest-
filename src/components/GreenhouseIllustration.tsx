import { motion } from 'framer-motion';

export function GreenhouseIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-[480px] select-none">
      {/* Soft glowing backdrop */}
      <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-emerald-200/50 via-green-100/40 to-amber-100/40 blur-2xl" />

      <svg
        viewBox="0 0 460 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full drop-shadow-xl"
        role="img"
        aria-label="Animated Smart Greenhouse Illustration"
      >
        {/* Sun */}
        <motion.g
          animate={{ scale: [1, 1.07, 1], rotate: [0, 8, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '375px', originY: '68px' }}
        >
          <circle cx="375" cy="68" r="34" fill="#FDE68A" opacity="0.55" />
          <circle cx="375" cy="68" r="22" fill="#F59E0B" />
        </motion.g>

        {/* Ground base */}
        <rect x="28" y="302" width="404" height="24" rx="12" fill="#1B4332" />
        <rect x="40" y="294" width="380" height="14" rx="7" fill="#2D6A4F" />

        {/* Greenhouse Frame */}
        <path
          d="M66 156L230 56L394 156V296H66V156Z"
          fill="#ECFDF5"
          fillOpacity="0.88"
          stroke="#1B4332"
          strokeWidth="6"
          strokeLinejoin="round"
        />

        {/* Glass roof panels */}
        <path d="M230 56V296" stroke="#52B788" strokeWidth="3.5" strokeDasharray="6 4" />
        <path d="M148 106V296" stroke="#95D5B2" strokeWidth="2.5" />
        <path d="M312 106V296" stroke="#95D5B2" strokeWidth="2.5" />
        <path d="M66 156H394" stroke="#2D6A4F" strokeWidth="4" />

        {/* LED Grow Light bar inside roof */}
        <motion.rect
          x="165"
          y="162"
          width="130"
          height="10"
          rx="5"
          fill="#F59E0B"
          animate={{ opacity: [0.65, 1, 0.65] }}
          transition={{ duration: 2.4, repeat: Infinity }}
        />
        <motion.path
          d="M175 172L145 255H315L285 172H175Z"
          fill="url(#growBeam)"
          animate={{ opacity: [0.22, 0.45, 0.22] }}
          transition={{ duration: 2.4, repeat: Infinity }}
        />

        {/* Growing Plants Row */}
        {[120, 195, 270, 340].map((cx, idx) => (
          <motion.g
            key={cx}
            initial={{ scaleY: 0.2, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{
              duration: 1.1,
              delay: 0.2 + idx * 0.18,
              ease: 'easeOut',
            }}
            style={{ originX: `${cx}px`, originY: '294px' }}
          >
            {/* Soil mound */}
            <ellipse cx={cx} cy="292" rx="26" ry="7" fill="#5C4033" />
            {/* Stem */}
            <path
              d={`M${cx} 290V${215 - (idx % 2) * 14}`}
              stroke="#1B4332"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Left leaf */}
            <motion.path
              d={`M${cx} 258C${cx - 28} 254 ${cx - 32} 228 ${cx - 8} 234C${cx - 2} 236 ${cx} 250 ${cx} 258Z`}
              fill="#40916C"
              animate={{ rotate: [-2, 3, -2] }}
              transition={{ duration: 3.5 + idx * 0.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: `${cx}px`, originY: '258px' }}
            />
            {/* Right leaf */}
            <motion.path
              d={`M${cx} 244C${cx + 28} 240 ${cx + 32} 214 ${cx + 8} 220C${cx + 2} 222 ${cx} 236 ${cx} 244Z`}
              fill="#52B788"
              animate={{ rotate: [2, -3, 2] }}
              transition={{ duration: 3.8 + idx * 0.3, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: `${cx}px`, originY: '244px' }}
            />
            {/* Top sprout / fruit */}
            <circle
              cx={cx}
              cy={212 - (idx % 2) * 14}
              r={idx === 1 ? 8 : 6}
              fill={idx === 0 || idx === 2 ? '#EF4444' : '#74C69D'}
            />
          </motion.g>
        ))}

        {/* Sensor Node Badge on left post */}
        <rect x="78" y="182" width="44" height="30" rx="8" fill="#1B4332" />
        <motion.circle
          cx="100"
          cy="197"
          r="5"
          fill="#4ADE80"
          animate={{ scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 1.8, repeat: Infinity }}
        />

        <defs>
          <linearGradient id="growBeam" x1="230" y1="172" x2="230" y2="255" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FCD34D" stopOpacity="0.6" />
            <stop offset="1" stopColor="#FCD34D" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
