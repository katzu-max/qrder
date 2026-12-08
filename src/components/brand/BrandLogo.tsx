import React from "react";
import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  withLink?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = "md",
  className = "",
  withLink = true,
}) => {
  // Dimensions based on 843x375 aspect ratio (~2.248:1)
  const sizeMap = {
    sm: { width: 90, height: 40 },
    md: { width: 124, height: 55 },
    lg: { width: 180, height: 80 },
    xl: { width: 240, height: 107 },
  };

  const { width, height } = sizeMap[size];

  const content = (
    <div className={`inline-flex items-center select-none ${className}`}>
      <Image
        src="/images/QRder_logo.png"
        alt="QRDER - Scan. Order. Enjoy."
        width={width}
        height={height}
        priority
        className="h-auto w-auto max-h-full object-contain rounded-lg"
      />
    </div>
  );

  if (withLink) {
    return (
      <Link href="/" className="inline-block transition-opacity hover:opacity-90">
        {content}
      </Link>
    );
  }

  return content;
};
