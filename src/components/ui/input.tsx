"use client";

import { TextInput } from "@astryxdesign/core/TextInput";

export interface InputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  description?: string;
  error?: string;
  type?: "text" | "email" | "search" | "url" | "tel" | "password";
  isRequired?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  htmlName?: string;
  containerClassName?: string;
}

export function Input({
  label,
  value,
  onChange,
  placeholder,
  description,
  error,
  type = "text",
  isRequired = false,
  isDisabled = false,
  isReadOnly = false,
  htmlName,
  containerClassName,
}: InputProps) {
  return (
    <TextInput
      label={label}
      value={value}
      onChange={(nextValue) => onChange(nextValue)}
      placeholder={placeholder}
      description={description}
      status={error ? { type: "error", message: error } : undefined}
      type={type}
      isRequired={isRequired}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      htmlName={htmlName}
      size="md"
      containerClassName={containerClassName}
    />
  );
}
