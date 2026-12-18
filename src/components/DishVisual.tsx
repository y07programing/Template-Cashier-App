import { useState } from 'react';
import { Utensils } from 'lucide-react';
import type { Dish } from '../types';

interface DishVisualProps {
  dish: Dish;
  className?: string;
}

function EditorialPlateSvg({ illustrationKey }: { illustrationKey?: Dish['illustrationKey'] }) {
  switch (illustrationKey) {
    case 'sourdough':
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#ECE6DA]">
          <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
            <rect width="240" height="180" fill="#ECE6DA" />
            <circle cx="120" cy="92" r="62" fill="#F8F5EF" stroke="#D5CCC0" strokeWidth="1.5" />
            <ellipse cx="112" cy="90" rx="34" ry="26" fill="#C9A276" opacity="0.92" />
            <path d="M88 86 Q112 72 134 86" stroke="#8F693E" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M94 98 Q112 88 128 98" stroke="#8F693E" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <rect x="134" y="96" width="24" height="16" rx="2" fill="#EFE4B8" stroke="#D6C48A" strokeWidth="1" />
          </svg>
        </div>
      );
    case 'little_gem':
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#E8ECE6]">
          <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
            <rect width="240" height="180" fill="#E8ECE6" />
            <circle cx="120" cy="92" r="62" fill="#F8F7F2" stroke="#CDD4C8" strokeWidth="1.5" />
            <path d="M84 106 Q92 64 120 68 Q116 106 84 106 Z" fill="#5F7A5B" />
            <path d="M156 106 Q148 64 120 68 Q124 106 156 106 Z" fill="#4E684B" />
            <path d="M96 112 Q120 56 144 112 Q120 124 96 112 Z" fill="#7D9875" />
            <circle cx="106" cy="94" r="6" fill="#B86B6B" opacity="0.85" />
            <circle cx="136" cy="86" r="5" fill="#B86B6B" opacity="0.85" />
            <circle cx="122" cy="108" r="3" fill="#B59364" />
            <circle cx="102" cy="78" r="2.5" fill="#B59364" />
          </svg>
        </div>
      );
    case 'crispy_potatoes':
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#EFEAE0]">
          <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
            <rect width="240" height="180" fill="#EFEAE0" />
            <ellipse cx="120" cy="92" rx="68" ry="54" fill="#F9F7F2" stroke="#D8D0C2" strokeWidth="1.5" />
            <ellipse cx="96" cy="84" rx="18" ry="12" transform="rotate(-18 96 84)" fill="#C89E5D" />
            <ellipse cx="132" cy="78" rx="16" ry="11" transform="rotate(16 132 78)" fill="#BA8E4E" />
            <ellipse cx="110" cy="106" rx="19" ry="12" transform="rotate(8 110 106)" fill="#D2AC70" />
            <ellipse cx="144" cy="102" rx="14" ry="10" transform="rotate(-24 144 102)" fill="#C19655" />
            <circle cx="102" cy="80" r="2" fill="#4C6345" />
            <circle cx="128" cy="104" r="2" fill="#4C6345" />
            <circle cx="134" cy="76" r="2" fill="#4C6345" />
          </svg>
        </div>
      );
    case 'broccolini':
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#E7EAE4]">
          <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
            <rect width="240" height="180" fill="#E7EAE4" />
            <ellipse cx="120" cy="92" rx="68" ry="52" fill="#F7F6F1" stroke="#CBD1C7" strokeWidth="1.5" />
            <line x1="78" y1="108" x2="146" y2="70" stroke="#4D6646" strokeWidth="5" strokeLinecap="round" />
            <line x1="88" y1="118" x2="156" y2="82" stroke="#5A7552" strokeWidth="5" strokeLinecap="round" />
            <line x1="94" y1="98" x2="148" y2="96" stroke="#3F5639" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="150" cy="68" r="10" fill="#364C31" />
            <circle cx="160" cy="80" r="9" fill="#3E5638" />
            <circle cx="152" cy="96" r="8" fill="#2F442A" />
            <circle cx="96" cy="112" r="9" fill="#DFCA74" opacity="0.9" />
          </svg>
        </div>
      );
    case 'orange_wine':
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#F1E8DD]">
          <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
            <rect width="240" height="180" fill="#F1E8DD" />
            <circle cx="120" cy="92" r="56" fill="#FAF6F0" stroke="#DFD3C3" strokeWidth="1.5" />
            <path d="M98 48 H142 L138 92 C136 106 128 112 120 112 C112 112 104 106 102 92 Z" fill="none" stroke="#6E6356" strokeWidth="1.8" />
            <path d="M101 74 H139 L137.5 91 C136 104 128 110 120 110 C112 110 104 104 102.5 91 Z" fill="#C97F3A" opacity="0.72" />
            <line x1="120" y1="112" x2="120" y2="140" stroke="#6E6356" strokeWidth="1.8" />
            <line x1="102" y1="140" x2="138" y2="140" stroke="#6E6356" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      );
    case 'espresso_martini':
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#EAE5DE]">
          <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
            <rect width="240" height="180" fill="#EAE5DE" />
            <circle cx="120" cy="92" r="56" fill="#F7F4EE" stroke="#D5CCC0" strokeWidth="1.5" />
            <path d="M84 62 H156 L120 104 Z" fill="#3B2B22" />
            <ellipse cx="120" cy="62" rx="36" ry="5" fill="#B69B7B" />
            <ellipse cx="114" cy="62" rx="3" ry="1.8" fill="#2A1C15" />
            <ellipse cx="120" cy="60.5" rx="3" ry="1.8" fill="#2A1C15" />
            <ellipse cx="126" cy="62" rx="3" ry="1.8" fill="#2A1C15" />
            <line x1="120" y1="104" x2="120" y2="140" stroke="#5A5147" strokeWidth="1.8" />
            <line x1="102" y1="140" x2="138" y2="140" stroke="#5A5147" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      );
    default:
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#ECE8DF] text-[#7A7267]">
          <Utensils className="h-7 w-7 stroke-[1.5]" />
        </div>
      );
  }
}

export function DishVisual({ dish, className = '' }: DishVisualProps) {
  const [failed, setFailed] = useState(false);

  if (dish.imageUrl && !failed) {
    return (
      <img
        src={dish.imageUrl}
        alt={dish.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${className}`}
        loading="eager"
      />
    );
  }

  return <EditorialPlateSvg illustrationKey={dish.illustrationKey} />;
}
