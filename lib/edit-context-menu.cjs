function editContextMenuTemplate(parameters = {}) {
  const flags = parameters.editFlags || {};
  if (!parameters.isEditable) {
    if (!parameters.selectionText) return [];
    return [{ role: "copy", enabled: flags.canCopy !== false }];
  }

  return [
    { role: "undo", enabled: Boolean(flags.canUndo) },
    { role: "redo", enabled: Boolean(flags.canRedo) },
    { type: "separator" },
    { role: "cut", enabled: Boolean(flags.canCut) },
    { role: "copy", enabled: Boolean(flags.canCopy) },
    { role: "paste", enabled: Boolean(flags.canPaste) },
    { role: "delete", enabled: Boolean(flags.canDelete) },
    { type: "separator" },
    { role: "selectAll", enabled: flags.canSelectAll !== false },
  ];
}

module.exports = { editContextMenuTemplate };
