export function FloatingLeaves() {
  const leaves = [
    { left: '6%', top: '14%', delay: '0s', size: 26, opacity: 0.28 },
    { left: '88%', top: '18%', delay: '1.2s', size: 30, opacity: 0.24 },
    { left: '16%', top: '68%', delay: '2.1s', size: 22, opacity: 0.22 },
    { left: '82%', top: '62%', delay: '0.7s', size: 28, opacity: 0.26 },
    { left: '48%', top: '10%', delay: '1.7s', size: 20, opacity: 0.2 },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {leaves.map((leaf, i) => (
        <svg
          key={i}
          width={leaf.size}
          height={leaf.size}
          viewBox="0 0 32 32"
          fill="none"
          className="animate-float-leaf absolute"
          style={{
            left: leaf.left,
            top: leaf.top,
            animationDelay: leaf.delay,
            opacity: leaf.opacity,
          }}
        >
          <path
            d="M27 5C14 5 6 13 6 25C18 25 27 17 27 5Z"
            fill="#2D6A4F"
          />
          <path
            d="M6 25L22 10"
            stroke="#D8F3DC"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </div>
  );
}
