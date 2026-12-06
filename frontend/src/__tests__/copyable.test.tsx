import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CopyableText } from "@/components/CopyableText";

describe("CopyableText component", () => {
  it("displays shortened address, 'Click to copy' tooltip, and copies full address on click", async () => {
    const fullAddr = "bc1qs604c7jv6amk4cxqlnvuxv26hv3e48cds4m0ew";
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    render(<CopyableText value={fullAddr} head={8} tail={6} />);

    expect(screen.getByText("bc1qs604...s4m0ew")).toBeInTheDocument();
    expect(screen.getByText("Click to copy")).toBeInTheDocument();

    const btn = screen.getByRole("button", { name: `Click to copy ${fullAddr}` });
    expect(btn).toHaveAttribute("title", `Click to copy: ${fullAddr}`);

    fireEvent.click(btn);

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(fullAddr);
      expect(screen.getByText("Copied!")).toBeInTheDocument();
    });
  });
});
