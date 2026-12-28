"use client";

export default function PrintButton() {
  return (
    <button type="button" className="print-button" onClick={() => window.print()}>
      Print this packet
    </button>
  );
}
