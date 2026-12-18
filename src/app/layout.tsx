import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "../presentation/components/layout/Providers";

export const metadata: Metadata = {
  title:
    "WeR-RTA (Welfare and Rights Royal Thai Army) | ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก (ฝกพ.ศปก.ทบ.) และ กองสิทธิกำลังพล กรมกำลังพลทหารบก (กสพ.สปบ.กพ.ทบ.)",
  description:
    "ระบบสารสนเทศเพื่อการบริหารจัดการสิทธิและสวัสดิการกำลังพล (WeR-RTA : Welfare and Rights Royal Thai Army) ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก (ฝกพ.ศปก.ทบ.) และ กองสิทธิกำลังพล กรมกำลังพลทหารบก (กสพ.สปบ.กพ.ทบ.)",
  icons: {
    icon: `${process.env.NEXT_PUBLIC_BASE_PATH || "/wer-rta"}/images/logo.png`,
    apple: `${process.env.NEXT_PUBLIC_BASE_PATH || "/wer-rta"}/images/logo.png`,
  },
  keywords: [
    "WeR-RTA",
    "Welfare and Rights Royal Thai Army",
    "ส่วนกำลังพล ฝ่ายกำลังพล ศูนย์ปฏิบัติการกองทัพบก",
    "ฝกพ.ศปก.ทบ.",
    "กองสิทธิกำลังพล กรมกำลังพลทหารบก",
    "กสพ.สปบ.กพ.ทบ.",
    "สิทธิกำลังพลกองทัพบก",
    "ศปก.ทบ.",
    "กพ.ทบ.",
    "กพ.3",
    "กพ.4",
    "ประมาณการสิทธิ 4 หมวด",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-gradient-to-br from-[#e5f2f0] via-[#e9f2f7] to-[#e3ecfa] bg-fixed text-slate-900 font-sans antialiased selection:bg-[#0f4c5c] selection:text-white">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
