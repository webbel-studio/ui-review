import { UiReviewMount } from "@webbel/ui-review";

// Default mount (no enabled): hidden in automated browsers, shown for humans.
export default function PlainPage() {
  return (
    <main style={{ fontFamily: "sans-serif", padding: 32 }}>
      <h1>Plain page</h1>
      <UiReviewMount />
    </main>
  );
}
