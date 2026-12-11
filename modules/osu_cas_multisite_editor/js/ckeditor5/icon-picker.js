/**
 * @file
 * Icon picker for CKEditor 5: a toolbar button that inserts an OSU brand icon
 * or a Font Awesome icon as the same empty <span class="…"></span> the
 * CKEditor 4 "OSU Icons" dialog wrote.
 *
 * A stopgap. The contrib UI Icons module is where OSU is heading, but its
 * releases that are safe to run need Drupal 11. This file is written to be
 * thrown away when that arrives:
 *
 *  - it stores nothing of its own. An icon is plain markup that displays, and
 *    survives editing, with this plugin gone (the "keep empty elements"
 *    plugin is what protects it, not this one);
 *  - it is one toolbar item, osuCasIcon. Take that off the toolbars, delete
 *    the osu_cas_multisite_editor_icon_picker definition, its library, this
 *    file, icon-picker-data.json, the stylesheet and the IconPicker class,
 *    and nothing else refers to any of it.
 *
 * Plain script on the CKEditor5 global, no build step.
 */
(function (Drupal, CKEditor5) {
  const { Plugin, Command } = CKEditor5.core;
  const { createDropdown, View } = CKEditor5.ui;

  const TOOLBAR_ICON =
    '<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path d="M10 1.8l2.5 5.3 5.7.7-4.2 4 1.1 5.7L10 14.7l-5.1 2.8L6 11.8l-4.2-4 5.7-.7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  // The choices the CKEditor 4 dialog offered, plus "none" for an icon that
  // should simply follow the text around it (inside a button, say).
  const COLORS = [
    ['primary', 'Orange'],
    ['dark', 'Dark'],
    ['light', 'Light'],
    ['white', 'White'],
    ['pine', 'Pine'],
    ['luminance', 'Luminance'],
    ['rogue-wave', 'Rogue Wave'],
    ['stratosphere', 'Stratosphere'],
    ['', 'Same as the text'],
  ];
  const SIZES = [
    ['fa-2x', 'Small'],
    ['fa-3x', 'Medium'],
    ['fa-5x', 'Large'],
    ['fa-7x', 'Extra large'],
    ['', 'Same as the text'],
  ];
  const FA_STYLES = { s: 'fa-solid', r: 'fa-regular', b: 'fa-brands' };

  let dataPromise = null;
  function loadIcons(url) {
    if (!dataPromise) {
      dataPromise = fetch(url, { credentials: 'same-origin' })
        .then((response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          return response.json();
        })
        .catch((error) => {
          // Let a later attempt try again.
          dataPromise = null;
          throw error;
        });
    }
    return dataPromise;
  }

  class InsertIconCommand extends Command {
    refresh() {
      const { model } = this.editor;
      const position = model.document.selection.getFirstPosition();
      this.isEnabled = !!position && model.schema.checkChild(position, '$text');
    }

    execute({ classes }) {
      const { editor } = this;
      // Only class tokens ever reach the markup.
      const safe = String(classes)
        .split(/\s+/)
        .filter((token) => /^[A-Za-z0-9_-]+$/.test(token))
        .join(' ');
      if (!safe) {
        return;
      }
      // Go through the editor's own reading of the markup rather than
      // building model elements by hand: whatever General HTML Support makes
      // of an empty span is then exactly what loading a saved page makes.
      const view = editor.data.processor.toView(`<span class="${safe}"></span>`);
      const fragment = editor.data.toModel(view, '$clipboardHolder');
      editor.model.change((writer) => {
        const { selection } = editor.model.document;
        // An icon dropped into a link belongs to the link: it takes the
        // address and everything else that makes the link one link (its
        // button style, "open in new window", any other attribute on the
        // <a>). Left without them it would cut the link in two.
        const linkAttributes = Array.from(selection.getAttributes()).filter(
          ([name]) => name.startsWith('link') || name === 'htmlA',
        );
        if (selection.hasAttribute('linkHref')) {
          Array.from(writer.createRangeIn(fragment).getItems()).forEach((item) => {
            linkAttributes.forEach(([name, value]) => {
              if (editor.model.schema.checkAttribute(item, name)) {
                writer.setAttribute(name, value, item);
              }
            });
          });
        }
        editor.model.insertContent(fragment);
      });
    }
  }

  class OsuCasIconPicker extends Plugin {
    static get pluginName() {
      return 'OsuCasIconPicker';
    }

    init() {
      const { editor } = this;
      const config = editor.config.get('osuCasIconPicker') || {};
      const command = new InsertIconCommand(editor);
      editor.commands.add('insertOsuCasIcon', command);

      editor.ui.componentFactory.add('osuCasIcon', (locale) => {
        const dropdown = createDropdown(locale);
        dropdown.buttonView.set({
          label: Drupal.t('Insert icon'),
          icon: TOOLBAR_ICON,
          tooltip: true,
        });
        dropdown.bind('isEnabled').to(command);

        const panel = new View(locale);
        panel.setTemplate({
          tag: 'div',
          attributes: {
            // ck-reset_all-excluded: the toolbar's reset would otherwise
            // replace the icon fonts with the interface font.
            class: ['osu-cas-icon-picker', 'ck-reset_all-excluded'],
          },
        });
        dropdown.panelView.children.add(panel);

        let built = false;
        dropdown.on('change:isOpen', () => {
          if (!dropdown.isOpen) {
            return;
          }
          if (!built) {
            built = true;
            this.buildPanel(panel.element, config.dataUrl, (classes) => {
              editor.execute('insertOsuCasIcon', { classes });
              dropdown.isOpen = false;
              editor.editing.view.focus();
            });
          }
          const search = panel.element.querySelector('input[type="search"]');
          if (search) {
            setTimeout(() => search.focus(), 0);
          }
        });

        return dropdown;
      });
    }

    /**
     * Fills the dropdown panel. Plain DOM: nothing here needs CKEditor's
     * view classes, and plain DOM is what a replacement will not miss.
     */
    buildPanel(root, dataUrl, onPick) {
      const el = (tag, attrs, text) => {
        const node = document.createElement(tag);
        Object.keys(attrs || {}).forEach((name) => node.setAttribute(name, attrs[name]));
        if (text) {
          node.textContent = text;
        }
        return node;
      };
      const select = (label, options, initial) => {
        const wrap = el('label', {}, label);
        const node = el('select');
        options.forEach(([value, text]) => {
          const option = el('option', { value }, Drupal.t(text));
          option.selected = value === initial;
          node.appendChild(option);
        });
        wrap.appendChild(node);
        return [wrap, node];
      };

      // Typing in the panel must not reach the toolbar's own key handling
      // (arrow keys move between toolbar items). Escape still closes.
      root.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') {
          event.stopPropagation();
        }
      });

      const tabs = el('div', { class: 'osu-cas-icon-picker__row' });
      const tabOsu = el('button', { type: 'button', class: 'osu-cas-icon-picker__tab', 'aria-pressed': 'true' }, Drupal.t('OSU icons'));
      const tabFa = el('button', { type: 'button', class: 'osu-cas-icon-picker__tab', 'aria-pressed': 'false' }, Drupal.t('Font Awesome'));
      tabs.append(tabOsu, tabFa);

      const options = el('div', { class: 'osu-cas-icon-picker__row' });
      const [colorWrap, color] = select(Drupal.t('Color'), COLORS, 'primary');
      const [sizeWrap, size] = select(Drupal.t('Size'), SIZES, 'fa-3x');
      options.append(colorWrap, sizeWrap);

      const searchRow = el('div', { class: 'osu-cas-icon-picker__row' });
      const search = el('input', { type: 'search', placeholder: Drupal.t('Filter icons'), 'aria-label': Drupal.t('Filter icons') });
      searchRow.appendChild(search);

      const grids = {
        osu: el('div', { class: 'osu-cas-icon-picker__grid' }),
        fa: el('div', { class: 'osu-cas-icon-picker__grid', hidden: '' }),
      };
      const status = el('p', { class: 'osu-cas-icon-picker__status', 'aria-live': 'polite' }, Drupal.t('Loading icons…'));
      root.append(tabs, options, searchRow, grids.osu, grids.fa, status);

      let active = 'osu';
      const filter = () => {
        const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
        let shown = 0;
        Array.from(grids[active].children).forEach((button) => {
          const hit = words.every((word) => button.dataset.search.indexOf(word) !== -1);
          button.hidden = !hit;
          shown += hit ? 1 : 0;
        });
        status.textContent = Drupal.formatPlural(shown, '1 icon', '@count icons');
      };
      const show = (which) => {
        active = which;
        grids.osu.hidden = which !== 'osu';
        grids.fa.hidden = which !== 'fa';
        tabOsu.setAttribute('aria-pressed', String(which === 'osu'));
        tabFa.setAttribute('aria-pressed', String(which === 'fa'));
        filter();
      };
      tabOsu.addEventListener('click', () => show('osu'));
      tabFa.addEventListener('click', () => show('fa'));
      search.addEventListener('input', filter);

      const add = (grid, classes, name, terms) => {
        const button = el('button', { type: 'button', class: 'osu-cas-icon-picker__icon', title: name, 'aria-label': name });
        button.dataset.classes = classes;
        button.dataset.search = `${name} ${terms || ''}`.toLowerCase();
        button.appendChild(el('span', { class: classes, 'aria-hidden': 'true' }));
        grid.appendChild(button);
      };
      const pick = (event) => {
        const button = event.target.closest('button[data-classes]');
        if (button) {
          onPick([color.value, button.dataset.classes, size.value].filter(Boolean).join(' '));
        }
      };
      grids.osu.addEventListener('click', pick);
      grids.fa.addEventListener('click', pick);

      loadIcons(dataUrl)
        .then((data) => {
          data.osu.forEach((name) => add(grids.osu, `icon-osu-${name}`, name.replace(/-/g, ' ')));
          // The list of names and the icon font are published separately and
          // drift apart; drop any name the font on this page cannot draw
          // rather than offer an empty square.
          Array.from(grids.osu.children).forEach((button) => {
            const glyph = window.getComputedStyle(button.firstChild, '::before').content;
            if (!glyph || glyph === 'none' || glyph === 'normal') {
              button.remove();
            }
          });
          data.fa.forEach(([name, styles, terms]) => {
            styles.split('').forEach((style) => {
              add(grids.fa, `${FA_STYLES[style]} fa-${name}`, name.replace(/-/g, ' '), terms);
            });
          });
          filter();
        })
        .catch(() => {
          status.textContent = Drupal.t('The icon list could not be loaded.');
        });
    }
  }

  CKEditor5.osuCasMultisiteEditor = CKEditor5.osuCasMultisiteEditor || {};
  CKEditor5.osuCasMultisiteEditor.IconPicker = OsuCasIconPicker;
})(Drupal, CKEditor5);
