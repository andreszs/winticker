const test = require("node:test");
const assert = require("node:assert/strict");
const { editContextMenuTemplate } = require("../lib/edit-context-menu.cjs");

test("builds the standard editing menu for every editable input", () => {
  const template = editContextMenuTemplate({
    isEditable: true,
    editFlags: {
      canUndo: true, canRedo: false, canCut: true, canCopy: true,
      canPaste: true, canDelete: true, canSelectAll: true,
    },
  });
  assert.deepEqual(template.filter((item) => item.role).map((item) => item.role), [
    "undo", "redo", "cut", "copy", "paste", "delete", "selectAll",
  ]);
  assert.equal(template.find((item) => item.role === "paste").enabled, true);
  assert.equal(template.find((item) => item.role === "redo").enabled, false);
});

test("offers copy for selected read-only text and nothing for an ordinary right click", () => {
  assert.deepEqual(editContextMenuTemplate({ selectionText: "WinTicker", editFlags: { canCopy: true } }), [{ role: "copy", enabled: true }]);
  assert.deepEqual(editContextMenuTemplate({}), []);
});
