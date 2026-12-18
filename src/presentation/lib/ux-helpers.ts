export interface PasswordCriterion {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordStrengthResult {
  score: number; // 0 to 100
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  colorClass: string;
  textColorClass: string;
  criteria: PasswordCriterion[];
  isValid: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const criteria: PasswordCriterion[] = [
    { id: "length", label: "อย่างน้อย 8 ตัวอักษร", met: password.length >= 8 },
    { id: "upper", label: "ตัวพิมพ์ใหญ่ (A-Z)", met: /[A-Z]/.test(password) },
    { id: "lower", label: "ตัวพิมพ์เล็ก (a-z)", met: /[a-z]/.test(password) },
    { id: "digit", label: "ตัวเลข (0-9)", met: /[0-9]/.test(password) },
    {
      id: "special",
      label: "อักขระพิเศษ (!@#$...)",
      met: /[!@#$%^&*(),.?":{}|<>\-_+=\[\]\\/]/.test(password),
    },
  ];

  if (!password) {
    return {
      score: 0,
      level: 0,
      label: "ยังไม่กรอกรหัสผ่าน",
      colorClass: "bg-slate-200",
      textColorClass: "text-slate-500",
      criteria,
      isValid: false,
    };
  }

  const metCount = criteria.filter((c) => c.met).length;
  const score = metCount * 20;

  if (metCount <= 1) {
    return {
      score,
      level: 1,
      label: "อ่อนมาก",
      colorClass: "bg-rose-500",
      textColorClass: "text-rose-600",
      criteria,
      isValid: false,
    };
  }
  if (metCount <= 3) {
    return {
      score,
      level: 2,
      label: "พอใช้",
      colorClass: "bg-amber-500",
      textColorClass: "text-amber-600",
      criteria,
      isValid: false,
    };
  }
  if (metCount === 4) {
    return {
      score,
      level: 3,
      label: "แข็งแรง",
      colorClass: "bg-sky-500",
      textColorClass: "text-sky-700",
      criteria,
      isValid: false,
    };
  }

  return {
    score: 100,
    level: 4,
    label: "แข็งแรงมาก",
    colorClass: "bg-emerald-500",
    textColorClass: "text-emerald-700",
    criteria,
    isValid: true,
  };
}

export function clampStepperValue(
  value: number,
  min: number,
  max: number,
  step = 1
): number {
  if (!Number.isFinite(value)) return min;
  const clamped = Math.min(max, Math.max(min, value));
  const precision = (step.toString().split(".")[1] || "").length;
  return Number(clamped.toFixed(precision));
}

