import { UiReviewMount } from "@webbel/ui-review";
import { Variant } from "@webbel/ui-review/variant";

export default function Page() {
  return (
    <main style={{ fontFamily: "sans-serif", padding: 32, maxWidth: 720 }}>
      <h1 data-testid="page-title">A heading you can trial-edit</h1>
      <p data-testid="mixed">
        Mixed content with <strong>emphasis</strong> inside one paragraph.
      </p>
      <p>
        <a href="/other" data-testid="icon-link">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7" fill="currentColor" />
          </svg>{" "}
          A link with an icon
        </a>
      </p>
      <ul>
        <li className="item">First item</li>
        <li className="item">Second item</li>
        <li className="item">Third item</li>
      </ul>
      <Variant
        id="cta"
        description="Call to action wording"
        options={{
          before: <button type="button">Submit</button>,
          after: <button type="button">Send it now</button>,
        }}
      />
      <p data-testid={'weird"quote'}>Element with a quote in its test id</p>
      <UiReviewMount enabled />
    </main>
  );
}
