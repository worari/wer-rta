import type { Metadata } from "next";
import { DoubleServiceCertificateManager } from "@/presentation/components/certificates/DoubleServiceCertificateManager";

export const metadata: Metadata = {
  title: "หนังสือรับรองเวลาราชการเป็นทวีคูณ | WeR-RTA",
  description:
    "ออกหนังสือรับรองการปฏิบัติราชการและรับรองเวลาราชการเป็นทวีคูณ ตามหนังสือสำนักเลขาธิการคณะรัฐมนตรี ที่ สร.๐๒๐๓/๑๒๔๕๐",
};

export default function DoubleServicePage() {
  return <DoubleServiceCertificateManager />;
}
