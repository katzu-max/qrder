"use client";

import React, { useState } from "react";
import Image from "next/image";
import { MenuItem } from "@/types/menu";

interface FoodVisualBadgeProps {
  iconType: MenuItem["iconType"];
  isAvailable: boolean;
  imagePath?: string;
  className?: string;
}

export const FoodVisualBadge: React.FC<FoodVisualBadgeProps> = ({
  iconType,
  isAvailable,
  imagePath,
  className = "",
}) => {
  const [hasError, setHasError] = useState(false);
  const showImage = Boolean(imagePath && !hasError);
  // Render high-fidelity, appetite-appealing custom SVG food illustrations
  const renderIllustration = () => {
    switch (iconType) {
      case "burger":
        return (
          <svg
            viewBox="0 0 160 120"
            className="w-32 h-24 drop-shadow-md select-none transition-transform group-hover:scale-105 duration-200"
            aria-label="Gourmet Burger Illustration"
          >
            <defs>
              <linearGradient id="burgerBunTop" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="50%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
              <linearGradient id="burgerPatty" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#5c2c16" />
                <stop offset="100%" stopColor="#3d1808" />
              </linearGradient>
              <linearGradient id="burgerBunBottom" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
            </defs>

            {/* Top Bun */}
            <path
              d="M 30 50 C 30 20, 130 20, 130 50 Z"
              fill="url(#burgerBunTop)"
            />
            {/* Sesame Seeds */}
            <ellipse cx="60" cy="33" rx="2" ry="1.2" fill="#fef3c7" transform="rotate(-15 60 33)" />
            <ellipse cx="80" cy="27" rx="2" ry="1.2" fill="#fef3c7" transform="rotate(5 80 27)" />
            <ellipse cx="100" cy="34" rx="2" ry="1.2" fill="#fef3c7" transform="rotate(20 100 34)" />
            <ellipse cx="70" cy="42" rx="2" ry="1.2" fill="#fef3c7" transform="rotate(-10 70 42)" />
            <ellipse cx="90" cy="40" rx="2" ry="1.2" fill="#fef3c7" transform="rotate(10 90 40)" />

            {/* Crisp Lettuce */}
            <path
              d="M 26 53 Q 35 48, 45 53 T 65 52 T 85 54 T 105 52 T 125 54 T 134 52 L 132 58 Q 115 62, 95 58 T 60 62 T 26 58 Z"
              fill="#22c55e"
            />

            {/* Tomato Slice */}
            <rect x="32" y="58" width="96" height="8" rx="4" fill="#ef4444" />
            <ellipse cx="50" cy="62" rx="4" ry="2" fill="#fca5a5" opacity="0.6" />
            <ellipse cx="110" cy="62" rx="4" ry="2" fill="#fca5a5" opacity="0.6" />

            {/* Melted Cheese (with drip) */}
            <polygon
              points="28,66 132,66 128,73 95,82 75,73 35,74"
              fill="#fbbf24"
            />

            {/* Juicy Beef Patty */}
            <rect x="25" y="72" width="110" height="15" rx="7.5" fill="url(#burgerPatty)" />
            {/* Grill lines */}
            <line x1="45" y1="74" x2="55" y2="85" stroke="#260e04" strokeWidth="2" strokeLinecap="round" />
            <line x1="75" y1="74" x2="85" y2="85" stroke="#260e04" strokeWidth="2" strokeLinecap="round" />
            <line x1="105" y1="74" x2="115" y2="85" stroke="#260e04" strokeWidth="2" strokeLinecap="round" />

            {/* Bottom Bun */}
            <path
              d="M 28 87 L 132 87 C 132 100, 28 100, 28 87 Z"
              fill="url(#burgerBunBottom)"
            />
          </svg>
        );

      case "chicken":
        return (
          <svg
            viewBox="0 0 160 120"
            className="w-32 h-24 drop-shadow-md select-none transition-transform group-hover:scale-105 duration-200"
            aria-label="Crispy Fried Chicken Meal Illustration"
          >
            <defs>
              <linearGradient id="chickenCrisp" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="60%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
              <linearGradient id="riceBowlGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
            </defs>

            {/* Gravy Cup in background */}
            <path d="M 100 45 L 135 45 L 130 70 L 105 70 Z" fill="#451a03" />
            <ellipse cx="117.5" cy="45" rx="17.5" ry="5" fill="#78350f" />
            <ellipse cx="117.5" cy="45" rx="13" ry="3.5" fill="#b45309" />

            {/* Hot Rice Dome */}
            <ellipse cx="55" cy="85" rx="36" ry="14" fill="#64748b" opacity="0.3" />
            <path
              d="M 24 80 C 24 55, 86 55, 86 80 Z"
              fill="url(#riceBowlGrad)"
            />
            {/* Steaming aroma curls */}
            <path
              d="M 45 48 Q 42 40, 48 35 Q 52 30, 48 24"
              stroke="#e2e8f0"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              opacity="0.7"
            />
            <path
              d="M 60 50 Q 57 42, 63 37 Q 67 32, 63 26"
              stroke="#e2e8f0"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Crispy Chicken Drumstick */}
            <g transform="rotate(-20 95 70)">
              {/* Bone Handle */}
              <rect x="52" y="66" width="22" height="8" rx="4" fill="#f8fafc" />
              <circle cx="53" cy="65" r="4.5" fill="#f8fafc" />
              <circle cx="53" cy="74" r="4.5" fill="#f8fafc" />
              {/* Meat Bulb */}
              <ellipse cx="98" cy="70" rx="30" ry="20" fill="url(#chickenCrisp)" />
              {/* Crunchy texture specks */}
              <circle cx="85" cy="65" r="2.5" fill="#78350f" opacity="0.7" />
              <circle cx="102" cy="62" r="2" fill="#78350f" opacity="0.7" />
              <circle cx="112" cy="72" r="2.5" fill="#78350f" opacity="0.7" />
              <circle cx="95" cy="78" r="3" fill="#78350f" opacity="0.7" />
              <circle cx="82" cy="74" r="2" fill="#fef3c7" opacity="0.8" />
              <circle cx="105" cy="68" r="2" fill="#fef3c7" opacity="0.8" />
            </g>
          </svg>
        );

      case "rice":
        return (
          <svg
            viewBox="0 0 160 120"
            className="w-32 h-24 drop-shadow-md select-none transition-transform group-hover:scale-105 duration-200"
            aria-label="Savory Rice Bowl Illustration"
          >
            <defs>
              <linearGradient id="riceBowlBody" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
            </defs>

            {/* Ceramic Bowl Shadow */}
            <ellipse cx="80" cy="98" rx="55" ry="12" fill="#000" opacity="0.4" />

            {/* Ceramic Bowl Exterior */}
            <path
              d="M 25 55 C 25 100, 135 100, 135 55 Z"
              fill="url(#riceBowlBody)"
            />
            {/* Bowl Rim */}
            <ellipse cx="80" cy="55" rx="55" ry="12" fill="#475569" />
            <ellipse cx="80" cy="55" rx="51" ry="10" fill="#f8fafc" />

            {/* Rice Mound */}
            <ellipse cx="80" cy="52" rx="46" ry="14" fill="#ffffff" />

            {/* Savory Meat Topping (Tapa/Sisig) */}
            <path
              d="M 45 48 Q 65 42, 85 48 Q 75 56, 50 54 Z"
              fill="#78350f"
            />
            <circle cx="55" cy="50" r="1.5" fill="#b45309" />
            <circle cx="70" cy="46" r="2" fill="#92400e" />
            <circle cx="80" cy="50" r="1.5" fill="#451a03" />

            {/* Sunny-Side Egg */}
            <ellipse cx="100" cy="50" rx="18" ry="10" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
            <ellipse cx="100" cy="49" rx="8" ry="6" fill="#f59e0b" />
            <ellipse cx="98" cy="47" rx="2.5" ry="1.5" fill="#fef3c7" />

            {/* Scallion Flecks */}
            <rect x="65" y="44" width="3" height="4" rx="1" fill="#22c55e" transform="rotate(25 65 44)" />
            <rect x="75" y="52" width="3" height="4" rx="1" fill="#22c55e" transform="rotate(-15 75 52)" />
            <rect x="90" y="42" width="3" height="4" rx="1" fill="#22c55e" transform="rotate(40 90 42)" />
          </svg>
        );

      case "fries":
        return (
          <svg
            viewBox="0 0 160 120"
            className="w-32 h-24 drop-shadow-md select-none transition-transform group-hover:scale-105 duration-200"
            aria-label="Golden Crispy French Fries Illustration"
          >
            <defs>
              <linearGradient id="fryBox" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="100%" stopColor="#991b1b" />
              </linearGradient>
              <linearGradient id="fryGold" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#ca8a04" />
              </linearGradient>
            </defs>

            {/* Crispy Fries protruding */}
            <rect x="52" y="18" width="8" height="55" rx="3" fill="url(#fryGold)" transform="rotate(-15 56 45)" />
            <rect x="64" y="14" width="9" height="60" rx="3" fill="url(#fryGold)" transform="rotate(-8 68 44)" />
            <rect x="76" y="10" width="8" height="64" rx="3" fill="url(#fryGold)" transform="rotate(2 80 42)" />
            <rect x="88" y="13" width="9" height="60" rx="3" fill="url(#fryGold)" transform="rotate(10 92 43)" />
            <rect x="100" y="18" width="8" height="55" rx="3" fill="url(#fryGold)" transform="rotate(18 104 45)" />
            <rect x="58" y="25" width="8" height="48" rx="3" fill="url(#fryGold)" transform="rotate(-5 62 49)" />
            <rect x="92" y="24" width="8" height="50" rx="3" fill="url(#fryGold)" transform="rotate(14 96 49)" />

            {/* Salt Crystals */}
            <circle cx="70" cy="22" r="1.5" fill="#ffffff" />
            <circle cx="84" cy="18" r="1.5" fill="#ffffff" />
            <circle cx="98" cy="26" r="1.5" fill="#ffffff" />
            <circle cx="62" cy="32" r="1.5" fill="#ffffff" />

            {/* Red Fast-Food Fry Carton */}
            <path
              d="M 45 52 L 115 52 L 105 105 L 55 105 Z"
              fill="url(#fryBox)"
            />
            {/* Front scoop curve of carton */}
            <path
              d="M 45 52 C 60 70, 100 70, 115 52 L 105 105 L 55 105 Z"
              fill="#b91c1c"
            />
            {/* Brand emblem circle on carton */}
            <circle cx="80" cy="78" r="10" fill="#fef3c7" opacity="0.9" />
            <circle cx="80" cy="78" r="8" fill="#45030e" />
            <text x="80" y="82" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="bold">Q</text>
          </svg>
        );

      case "drink":
        return (
          <svg
            viewBox="0 0 160 120"
            className="w-32 h-24 drop-shadow-md select-none transition-transform group-hover:scale-105 duration-200"
            aria-label="Ice Cold Refresher Drink Illustration"
          >
            <defs>
              <linearGradient id="drinkSoda" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="#0284c7" />
                <stop offset="100%" stopColor="#0369a1" />
              </linearGradient>
            </defs>

            {/* Straw */}
            <rect x="92" y="12" width="6" height="55" rx="3" fill="#f43f5e" transform="rotate(18 95 39)" />
            <line x1="90" y1="18" x2="98" y2="24" stroke="#ffffff" strokeWidth="2" />
            <line x1="94" y1="28" x2="102" y2="34" stroke="#ffffff" strokeWidth="2" />

            {/* Clear Cup Shadow */}
            <ellipse cx="80" cy="106" rx="30" ry="6" fill="#000" opacity="0.3" />

            {/* Clear Cup Body */}
            <path
              d="M 52 42 L 108 42 L 98 102 L 62 102 Z"
              fill="url(#drinkSoda)"
            />

            {/* Floating Ice Cubes */}
            <rect x="64" y="52" width="14" height="14" rx="3" fill="#ffffff" opacity="0.6" transform="rotate(12 71 59)" />
            <rect x="82" y="62" width="13" height="13" rx="3" fill="#ffffff" opacity="0.5" transform="rotate(-8 88 68)" />
            <rect x="68" y="75" width="12" height="12" rx="3" fill="#ffffff" opacity="0.5" transform="rotate(20 74 81)" />

            {/* Lemon/Calamansi Slice on Rim */}
            <circle cx="54" cy="42" r="13" fill="#facc15" stroke="#ca8a04" strokeWidth="2" />
            <circle cx="54" cy="42" r="10" fill="#fef08a" />
            <line x1="44" y1="42" x2="64" y2="42" stroke="#ca8a04" strokeWidth="1" />
            <line x1="54" y1="32" x2="54" y2="52" stroke="#ca8a04" strokeWidth="1" />

            {/* Domed Clear Lid */}
            <path
              d="M 50 42 C 50 28, 110 28, 110 42 Z"
              fill="#e2e8f0"
              opacity="0.4"
              stroke="#cbd5e1"
              strokeWidth="1.5"
            />
            <ellipse cx="80" cy="42" rx="30" ry="4" fill="#94a3b8" opacity="0.5" />
          </svg>
        );

      default:
        return (
          <div className="w-20 h-20 rounded-2xl bg-white/10 flex items-center justify-center text-white/80 font-bold text-xs">
            QRDER
          </div>
        );
    }
  };

  const getThemeBackground = () => {
    switch (iconType) {
      case "burger":
        return "from-[#2b1115] via-[#3a181e] to-[#1c080b]"; // Warm mahogany gourmet
      case "chicken":
        return "from-[#381608] via-[#481f0d] to-[#200b03]"; // Hearth roast amber
      case "rice":
        return "from-[#13221e] via-[#1c322c] to-[#0c1815]"; // Dark glazed porcelain slate
      case "fries":
        return "from-[#330f14] via-[#42141a] to-[#21070b]"; // Bistro crimson
      case "drink":
        return "from-[#0a2333] via-[#0f2e42] to-[#061621]"; // Frosty cold navy
      default:
        return "from-[#242424] to-[#141414]";
    }
  };

  return (
    <div className={`relative w-full select-none overflow-hidden ${className} ${showImage ? "bg-gray-100" : `flex items-center justify-center bg-linear-to-b p-3 ${getThemeBackground()}`}`}>
      {showImage && imagePath ? (
        <Image
          src={imagePath}
          alt=""
          fill
          sizes="(max-width: 639px) 104px, (max-width: 1023px) 50vw, 360px"
          className={`object-cover ${isAvailable ? "" : "grayscale opacity-70"}`}
          onError={() => setHasError(true)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center overflow-hidden [&>svg]:h-full [&>svg]:w-full" aria-hidden="true">
          {renderIllustration()}
        </div>
      )}
    </div>
  );
};
