/**
 * @file
 * Makes the CAS button styles on a link a choice of one.
 *
 * "Light button" and "Dark button" are link styles, which CKEditor 5 shows as
 * independent switches under Link properties: nothing stops an editor turning
 * both on, and a link carrying both classes is neither one thing nor the
 * other. This turns the other one off when one is turned on, so the switches
 * behave like the Style choice in the CKEditor 4 button dialog did. Both can
 * still be off (a plain link).
 *
 * Which styles belong together is decided by their classes, not their labels:
 * every link style that adds a class starting with the configured prefix
 * (cas-button-) is one of the group. A new button style added to the format
 * later joins in without touching this file.
 *
 * Plain script on the CKEditor5 global, no build step.
 */
(function (CKEditor5) {
  const { Plugin } = CKEditor5.core;

  class OsuCasExclusiveButtonStyles extends Plugin {
    static get pluginName() {
      return 'OsuCasExclusiveButtonStyles';
    }

    afterInit() {
      const { editor } = this;
      const command = editor.commands.get('link');
      if (!command || !command.manualDecorators) {
        return;
      }
      const config = editor.config.get('osuCasExclusiveButtonStyles') || {};
      const prefix = config.classPrefix || 'cas-button-';

      const classesOf = (decorator) => {
        const fromAttribute = (decorator.attributes && decorator.attributes.class) || '';
        const fromClasses = decorator.classes || [];
        return String(fromAttribute)
          .split(/\s+/)
          .concat(Array.isArray(fromClasses) ? fromClasses : String(fromClasses).split(/\s+/));
      };
      const group = () =>
        Array.from(command.manualDecorators).filter((decorator) =>
          classesOf(decorator).some((name) => name.indexOf(prefix) === 0),
        );

      // Ahead of everything else that listens to the command (Linkit stops
      // the event and runs the command again itself), so that every later
      // listener sees switches that already agree with each other.
      command.on(
        'execute',
        (evt, args) => {
          const states = args[1];
          if (!states || typeof states !== 'object') {
            return;
          }
          const members = group();
          const on = members.filter((decorator) => states[decorator.id] === true);
          if (on.length < 2) {
            return;
          }
          // The one that was off until now is the one just chosen. If that
          // does not single one out (both new, as when markup with two
          // classes is being re-saved), the first in toolbar order wins.
          const fresh = on.filter((decorator) => !decorator.value);
          const keep = fresh.length === 1 ? fresh[0] : on[0];
          on.forEach((decorator) => {
            if (decorator !== keep) {
              states[decorator.id] = false;
            }
          });
        },
        { priority: 'highest' },
      );
    }
  }

  CKEditor5.osuCasMultisiteEditor = CKEditor5.osuCasMultisiteEditor || {};
  CKEditor5.osuCasMultisiteEditor.ExclusiveButtonStyles = OsuCasExclusiveButtonStyles;
})(CKEditor5);
