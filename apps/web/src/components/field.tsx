import { useId, type ComponentProps } from "react";

/** Campo con el título dentro (docs/convenciones.md) y su error debajo. */
export function Field({
  label,
  error,
  ...props
}: ComponentProps<"input"> & { label: string; name: string; error?: string }) {
  const id = useId();
  const errId = error ? `${id}-error` : undefined;
  return (
    <div>
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input {...props} id={id} aria-invalid={error ? true : undefined} aria-describedby={errId} />
      </div>
      {error && (
        <p id={errId} className="mt-1 text-sm font-bold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextArea({
  label,
  error,
  ...props
}: ComponentProps<"textarea"> & { label: string; name: string; error?: string }) {
  const id = useId();
  const errId = error ? `${id}-error` : undefined;
  return (
    <div>
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <textarea {...props} id={id} aria-invalid={error ? true : undefined} aria-describedby={errId} />
      </div>
      {error && (
        <p id={errId} className="mt-1 text-sm font-bold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-danger/40 bg-sheet px-4 py-3 font-bold text-danger">
      {message}
    </p>
  );
}
