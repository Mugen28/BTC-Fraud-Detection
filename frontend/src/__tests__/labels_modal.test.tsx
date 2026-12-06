import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LabelsManagerModal } from "@/components/LabelsManagerModal";
import { api } from "@/lib/api";

describe("LabelsManagerModal unflag and delete UX", () => {
  it("keeps sticky Actions visible, supports Unflag toggle and Delete label", async () => {
    const addr = "bc1qsjtsdg000000000000000p8q5nrt5";
    const getLabelsSpy = vi.spyOn(api, "getLabels").mockResolvedValue({
      total: 1,
      items: [
        {
          address: addr,
          entity_name: "test",
          category: "hack",
          source: "custom/manual",
          confidence: "manual",
          is_flagged: true,
          notes: null,
          created_at: 1732610000,
          updated_at: 1732610000,
        },
      ],
    });
    const setFlagSpy = vi.spyOn(api, "setLabelFlagged").mockResolvedValue({
      status: "updated",
      address: addr,
      is_flagged: false,
    });
    const deleteSpy = vi.spyOn(api, "deleteLabel").mockResolvedValue({
      status: "deleted",
      address: addr,
    });
    const onChanged = vi.fn();

    render(<LabelsManagerModal open={true} onClose={vi.fn()} onChanged={onChanged} />);

    const unflagBtn = await screen.findByRole("button", { name: `Unflag label ${addr}` });
    const deleteBtn = screen.getByRole("button", { name: `Delete label ${addr}` });
    expect(unflagBtn).toBeInTheDocument();
    expect(deleteBtn).toBeInTheDocument();

    fireEvent.click(unflagBtn);
    await waitFor(() => {
      expect(setFlagSpy).toHaveBeenCalledWith(addr, false);
      expect(onChanged).toHaveBeenCalled();
    });

    fireEvent.click(deleteBtn);
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(addr);
      expect(getLabelsSpy).toHaveBeenCalled();
    });

    vi.restoreAllMocks();
  });
});
