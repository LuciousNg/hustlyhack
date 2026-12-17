"use client";

import { TextArea } from "@astryxdesign/core/TextArea";

export interface TextareaProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  description?: string;
  error?: string;
  rows?: number;
  maxLength?: number;
  isRequired?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  htmlName?: string;
  containerClassName?: string;
}

export function Textarea({
  label,
  value,
  onChange,
  placeholder,
  description,
  error,
  rows = 5,
  maxLength,
  isRequired = false,
  isDisabled = false,
  isReadOnly = false,
  htmlName,
  containerClassName,
}: TextareaProps) {
  const surfaceClasses = error
    ? "[&_textarea]:bg-[var(--arena-bg-canvas)] [&_textarea]:text-[var(--arena-text-primary)]"
    : "[&_textarea]:bg-[var(--arena-bg-canvas)] [&_textarea]:border-[var(--arena-border-strong)] [&_textarea]:text-[var(--arena-text-primary)]";

  return (
    <TextArea
      label={label}
      value={value}
      onChange={(nextValue) => onChange(nextValue)}
      placeholder={placeholder}
      description={description}
      status={error ? { type: "error", message: error } : undefined}
      rows={rows}
      maxLength={maxLength}
      isRequired={isRequired}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      htmlName={htmlName}
      size="md"
      containerClassName={`${surfaceClasses} ${containerClassName ?? ""}`.trim()}
    />
  );
}
