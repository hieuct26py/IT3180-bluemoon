import { forwardRef, useId } from 'react';

export const FormField = forwardRef(function FormField(
  { as: Control = 'input', id, label, hint, error, required, className = '', ...props },
  ref
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const describedBy = [
    props['aria-describedby'],
    hint && `${fieldId}-hint`,
    error && `${fieldId}-error`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-1.5 text-sm">
      <label htmlFor={fieldId} className="block font-medium text-slate-700">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-red-600">
            *
          </span>
        )}
      </label>
      <Control
        {...props}
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-slate-900 disabled:bg-slate-100 ${error ? 'border-red-500 focus:outline-red-600' : 'border-slate-300 focus:outline-blue-600'} ${className}`}
      />
      {hint && (
        <p id={`${fieldId}-hint`} className="text-slate-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${fieldId}-error`} role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </div>
  );
});
