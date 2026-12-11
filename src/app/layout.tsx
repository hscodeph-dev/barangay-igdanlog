import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title:{default:"Barangay Igdanlog",template:"%s | Barangay Igdanlog"}, description:"Official information portal project for Barangay Igdanlog. Content is pending verification." };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
