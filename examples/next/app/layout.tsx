import { UiReviewMount } from "@webbel/ui-review";
import type { ReactNode } from "react";

export const metadata = { title: "UI review example" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <UiReviewMount enabled />
      </body>
    </html>
  );
}
