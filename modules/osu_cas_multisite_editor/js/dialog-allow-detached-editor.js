/**
 * @file
 * Lets a modal dialog leave focus alone inside a CKEditor 5 that has moved
 * out of it.
 *
 * A jQuery UI modal dialog takes focus back from anything outside itself.
 * Core's ckeditor5.dialog.fix.js excepts elements that carry the "ck" class,
 * which covers the editor's main editing area and its toolbars. In fullscreen
 * mode the editor is moved out of the dialog to the page body, and the pieces
 * of it that do not carry that class themselves (a table cell is the one
 * editors meet: it is an editable of its own, without the class) then count as
 * outside the dialog: the moment a cell takes focus the dialog pulls it back,
 * so the cell cannot be typed in. Text outside tables was unaffected, which is
 * why only tables failed, and only in fullscreen.
 *
 * Anything inside an element with the "ck" class is CKEditor's own and is
 * left to it.
 */

(($) => {
  $.widget('ui.dialog', $.ui.dialog, {
    _allowInteraction(event) {
      const target = event.target;
      if (target && typeof target.closest === 'function' && target.closest('.ck')) {
        return true;
      }
      return this._super(event);
    },
  });
})(jQuery);
