import { Metadata } from "next";
import { Suspense } from "react";
import { MilitaryBenefitCalculator } from "@/presentation/components/calculator/MilitaryBenefitCalculator";
import { CardSkeleton } from "@/presentation/components/ui/skeleton";

export const metadata: Metadata = {
  title: "ระบบคำนวณประมาณการสิทธิกำลังพล 4 หมวด | Military Benefit Calculator",
  description: "เครื่องมือคำนวณประมาณการสิทธิประโยชน์ เงินสงเคราะห์ บำนาญพิเศษ และสิทธิทายาท 4 หมวด",
};

export default function CalculatorPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <CardSkeleton lines={4} />
          <CardSkeleton lines={6} />
        </div>
      }
    >
      <MilitaryBenefitCalculator />
    </Suspense>
  );
}
