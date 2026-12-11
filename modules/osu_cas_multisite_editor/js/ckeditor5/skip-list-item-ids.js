/**
 * @file
 * Keeps CKEditor 5's internal list item ids out of saved content.
 *
 * The list plugin writes data-list-item-id="e…" on every <li> it serialises,
 * so that two editors can tell items apart when content is pasted between
 * them. Drupal saves that output verbatim: filtered formats strip the
 * attribute again at render, Full HTML would print it, and either way every
 * save rewrites every id, which turns a one-word edit into a diff of the
 * whole list. CKEditor has an option to leave the ids out; this turns it on
 * for every read of the editor's data.
 */
((CKEditor5) => {
  class SkipListItemIds extends CKEditor5.core.Plugin {
    static get pluginName() {
      return 'OsuCasSkipListItemIds';
    }

    init() {
      this.editor.data.on(
        'get',
        (evt, args) => {
          args[0] = { ...(args[0] || {}), skipListItemIds: true };
        },
        { priority: 'high' },
      );
    }
  }

  CKEditor5.osuCasMultisiteEditor = CKEditor5.osuCasMultisiteEditor || {};
  CKEditor5.osuCasMultisiteEditor.SkipListItemIds = SkipListItemIds;
})(CKEditor5);
