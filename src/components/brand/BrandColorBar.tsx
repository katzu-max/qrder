import React from "react";

interface BrandColorBarProps {
  className?: string;
  height?: string;
  rounded?: boolean;
}

export const BrandColorBar: React.FC<BrandColorBarProps> = ({
  className = "",
  height = "h-1.5",
  rounded = false,
}) => {
  return (
    <div
      className={`w-full flex overflow-hidden ${rounded ? "rounded-full" : ""} ${className}`}
      aria-hidden="true"
    >
      <div className={`flex-1 ${height} bg-[#00c853]`} title="Green accent" />
      <div className={`flex-1 ${height} bg-[#ec4899]`} title="Pink accent" />
      <div className={`flex-1 ${height} bg-[#0ea5e9]`} title="Blue accent" />
      <div className={`flex-1 ${height} bg-[#f59e0b]`} title="Yellow accent" />
      <div className={`flex-1 ${height} bg-[#ef4444]`} title="Coral red accent" />
    </div>
  );
};
