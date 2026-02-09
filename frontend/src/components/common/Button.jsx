import React from "react";

export default function Button({
  className = "",
  variant = "primary",
  ...props
}) {
  const base =
    "inline-flex items-center justify-center rounded-lg font-medium transition-colors focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50";
  const styles =
    variant === "secondary"
      ? "border border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
      : "bg-brand-500 text-white hover:bg-brand-600";
  return <button className={`${base} ${styles} ${className}`} {...props} />;
}
