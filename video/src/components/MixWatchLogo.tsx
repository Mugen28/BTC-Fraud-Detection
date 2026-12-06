import React from "react";

export const MixWatchLogo: React.FC<{ size?: number; dark?: boolean }> = ({
  size = 56,
  dark = true,
}) => {
  const fill = dark ? "#111214" : "#FFFFFF";
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M14 2C7.373 2 2 7.373 2 14C2 20.627 7.373 26 14 26V2Z" fill={fill} />
      <path
        d="M17 6.5C21.142 7.82 24 10.67 24 14C24 17.33 21.142 20.18 17 21.5V6.5Z"
        fill={fill}
      />
    </svg>
  );
};
