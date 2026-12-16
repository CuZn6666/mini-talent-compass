import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { Status, Student } from '../types';

export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        <p className="muted">{description}</p>
      </div>
      {children}
    </header>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="modal-heading">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}>
          <X size={19} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export const statusLabels = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  COMPLETED: 'Completed',
  REJECTED: 'Rejected',
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={'badge ' + status}>{statusLabels[status]}</span>;
}

export function Avatar({ student }: { student: Student }) {
  const index = (student.firstName.charCodeAt(0) + student.lastName.charCodeAt(0)) % 5;
  return (
    <span className={'avatar tone-' + index} aria-hidden="true">
      {student.firstName[0]}
      {student.lastName[0]}
    </span>
  );
}

export function Tags({ value }: { value: string | null }) {
  return (
    <span className="tags">
      {value
        ?.split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
        .map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
    </span>
  );
}
