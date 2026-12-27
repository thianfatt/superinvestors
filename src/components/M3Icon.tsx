"use client";

interface M3IconProps {
  name: string;
  size?: 16 | 18 | 20 | 24 | 32 | 48;
  filled?: boolean;
  className?: string;
}

function opticalSizeFor(size: number): number {
  if (size <= 20) return 20;
  if (size <= 24) return 24;
  if (size <= 40) return 40;
  return 48;
}

export function M3Icon({
  name,
  size = 24,
  filled = false,
  className = "",
}: M3IconProps) {
  const opsz = opticalSizeFor(size);
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-rounded shrink-0 select-none ${
        filled ? "is-filled" : ""
      } ${className}`}
      style={{
        fontFamily: '"Material Symbols Rounded Local", "Material Symbols Rounded"',
        fontSize: `${size}px`,
        width: `${size}px`,
        height: `${size}px`,
        fontWeight: 400,
        fontStyle: "normal",
        lineHeight: 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' ${opsz}`,
      }}
    >
      {name}
    </span>
  );
}
