interface ProgressProps {
  value: number;
  total: number;
  label: string;
  unit?: string;
}

export function Progress({ value, total, label, unit }: ProgressProps) {
  return (
    <div className="evaluation-progress">
      <span className="evaluation-progress-label">
        {value}/{total}{unit ? ' ' + unit : ''}
      </span>
      <progress aria-label={label} value={value} max={Math.max(total, 1)} />
    </div>
  );
}
