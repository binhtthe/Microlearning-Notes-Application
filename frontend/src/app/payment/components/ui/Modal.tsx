// app/payment/components/ui/Modal.tsx
"use client";

import React, { useEffect } from "react";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  showOverlay?: boolean;
  overlayBlur?: boolean;
  overlayColor?: "gray" | "white" | "black" | "transparent"; // ✨ Thêm prop để chọn màu overlay
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  size = "md",
  showOverlay = true,
  overlayBlur = true,
  overlayColor = "white", // ✨ Mặc định là màu trắng
}) => {
  const sizeClasses = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
  };

  // ✨ Các tùy chọn màu overlay
  const overlayColorClasses = {
    gray: "bg-gray-500 bg-opacity-75",
    white: "bg-white bg-opacity-90",
    black: "bg-black/3 backdrop-blur-[0.3px]",
    transparent: "bg-transparent",
  };

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = "hidden";
      document.addEventListener("keydown", handleEscape);
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.body.style.overflow = "unset";
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        {/* ✨ Overlay với màu trắng */}
        {showOverlay && (
          <div
            className={`fixed inset-0 transition-opacity ${
              overlayBlur
                ? `${overlayColorClasses[overlayColor]} backdrop-blur-sm`
                : overlayColorClasses[overlayColor]
            }`}
            onClick={onClose}
            aria-hidden="true"
          />
        )}

        {/* Overlay tắt hoàn toàn - chỉ để click outside close */}
        {!showOverlay && (
          <div
            className="fixed inset-0 bg-transparent"
            onClick={onClose}
            aria-hidden="true"
          />
        )}

        {/* Modal positioning */}
        <span
          className="hidden sm:inline-block sm:align-middle sm:h-screen"
          aria-hidden="true"
        >
          &#8203;
        </span>

        {/* Modal */}
        <div
          className={`
          inline-block w-full ${
            sizeClasses[size]
          } p-6 my-8 overflow-hidden text-left align-middle 
          transition-all transform bg-white shadow-xl rounded-2xl relative
          ${!showOverlay ? "border-2 border-gray-300 shadow-2xl" : ""} 
        `}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-gray-900 leading-6">
              {title}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg hover:bg-gray-100"
              aria-label="Close modal"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="max-h-96 overflow-y-auto">{children}</div>
        </div>
      </div>
    </div>
  );
};
